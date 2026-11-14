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
	if got := ftsQuery(`Pan de "muerto"!`); got != `"pan"* "de"* "muerto"*` {
		t.Fatal(got)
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
