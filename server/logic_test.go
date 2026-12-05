package main

import (
	"slices"
	"strings"
	"testing"
)

func TestCanTransition(t *testing.T) {
	cases := []struct {
		role, from, to string
		ok             bool
	}{
		{"author", "", "draft", true},
		{"author", "", "published", false},
		{"author", "draft", "in_review", true},
		{"author", "in_review", "published", false},
		{"author", "published", "archived", true},
		{"author", "published", "draft", true}, // unpublish to edit
		{"author", "draft", "archived", true},
		{"author", "archived", "published", false},
		{"author", "published", "published", true}, // editing a published recipe
		{"reader", "", "draft", true},              // readers paste notes (PRD-11)
		{"reader", "in_review", "published", false},
		{"editor", "in_review", "published", true},
		{"admin", "archived", "published", true},
	}
	for _, c := range cases {
		if got := canTransition(c.role, c.from, c.to); got != c.ok {
			t.Errorf("%s %q→%q = %v, want %v", c.role, c.from, c.to, got, c.ok)
		}
	}
}

func TestSlugify(t *testing.T) {
	for in, want := range map[string]string{
		"Cabrito al Pastor":         "cabrito-al-pastor",
		"  Piñón & Nuez — Año 1950": "pinon-nuez-ano-1950",
		"Glorias de Linares!!":      "glorias-de-linares",
	} {
		if got := slugify(in); got != want {
			t.Errorf("slugify(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestLinkedIngredients(t *testing.T) {
	got := linkedIngredients([]IngredientLine{{Ingredient: "a"}, {Text: "sal al gusto"}, {Ingredient: "b"}, {Ingredient: "a"}})
	if !slices.Equal(got, []string{"a", "b"}) {
		t.Fatal(got)
	}
}

func TestFtsQuery(t *testing.T) {
	for in, want := range map[string]string{
		`Pan de "muerto"!`: `"pan"* OR "muerto"*`, // stopwords out, any word matches
		"machacado":        `"machacado"*`,        // one word: as before
		"Quiero preparar algo para este frío de invierno": `"frío"* OR "invierno"*`,
		"Para la receta": `"para"* OR "la"* OR "receta"*`, // only stopwords: keep them
		"":               "",
	} {
		if got := ftsQuery(in); got != want {
			t.Errorf("ftsQuery(%q) = %s, want %s", in, got, want)
		}
	}
}

func TestPhraseMatches(t *testing.T) {
	for _, c := range []struct {
		phrase string
		query  []string
		want   bool
	}{
		{"Invierno", []string{"frio", "invierno"}, true},
		{"frío", []string{"frios"}, true},              // accents and plurals
		{"Sopa", []string{"sopas"}, true},              // plural
		{"Invierno", []string{"invier"}, true},         // prefix of 4+ letters
		{"Invierno", []string{"inv"}, false},           // too short
		{"Pan", []string{"panela"}, false},             // not an inflection
		{"Día de Muertos", []string{"muertos"}, false}, // every word of the name
		{"Día de Muertos", []string{"dia", "muertos"}, true},
		{"Comida", []string{"comida"}, false}, // a name of stopwords only never matches
	} {
		if got := phraseMatches(c.phrase, c.query); got != c.want {
			t.Errorf("phraseMatches(%q, %v) = %v, want %v", c.phrase, c.query, got, c.want)
		}
	}
}

func TestRRF(t *testing.T) {
	// b is 2nd in both lists, so it beats a (1st in one list only).
	got := rrf([]string{"a", "b", "c"}, []string{"d", "b"})
	if strings.Join(got, ",") != "b,a,d,c" {
		t.Fatal(got)
	}
}

func TestNearest(t *testing.T) {
	x := &vectorIndex{v: map[string][]float32{}}
	x.set("near", []float32{1, 0.1})
	x.set("far", []float32{-1, 0})
	if got := x.nearest([]float32{2, 0}, 10); !slices.Equal(got, []string{"near"}) {
		t.Fatal(got)
	}
	// Only the head: within vectorMargin of the best hit, at most n.
	x.set("close", []float32{0.97, 0.243}) // ≈ 0.97, within 0.08 of "near" (≈ 0.995)
	x.set("tail", []float32{0.8, 0.6})     // 0.8: above SEARCH_MIN_SIMILARITY, behind the head
	if got := x.nearest([]float32{2, 0}, 10); !slices.Equal(got, []string{"near", "close"}) {
		t.Fatalf("head: %v", got)
	}
	if got := x.nearest([]float32{2, 0}, 1); !slices.Equal(got, []string{"near"}) {
		t.Fatalf("n: %v", got)
	}
	// The best hit is the head, but below SEARCH_MIN_SIMILARITY (≈ 0.1 and 0): nothing.
	y := &vectorIndex{v: map[string][]float32{}}
	y.set("weak", []float32{1, 0.1})
	y.set("orthogonal", []float32{1, 0})
	if got := y.nearest([]float32{0, 1}, 10); len(got) != 0 {
		t.Fatalf("below minSimilarity: %v", got)
	}
}

func TestUseVector(t *testing.T) {
	for q, want := range map[string]bool{
		"camote":                         false,
		"camote dulce":                   false,
		"Quiero preparar algo de camote": false, // stopwords don't count
		"postre de nuez y piloncillo":    true,
		"algo para este frío de invierno con familia": true,
	} {
		if got := useVector(q); got != want {
			t.Errorf("useVector(%q) = %v, want %v", q, got, want)
		}
	}
}

func TestGraphNeighbors(t *testing.T) {
	x := &vectorIndex{v: map[string][]float32{}}
	x.set("a", []float32{1, 0})
	x.set("b", []float32{0.9, 0.1})
	x.set("c", []float32{0, 1})
	x.set("d", []float32{-1, 0})
	got := x.graphNeighbors([]string{"a", "b", "c", "d", "missing"}, 3, 0.5)
	// a–b similar; c and d have no neighbour above 0.5; the pair appears once.
	if len(got) != 1 || got[0].Source != "a" || got[0].Target != "b" || got[0].S < 0.99 {
		t.Fatal(got)
	}
}
