package nutrition

import (
	"math"
	"testing"
)

func p(v float64) *float64 { return &v }

var flour = Ingredient{
	Nutrients: map[string]*float64{"kcal": p(364), "protein": p(10.33), "carbs": p(76.31), "sugars": p(0.27),
		"fat": p(0.98), "sat_fat": p(0.15), "fiber": p(2.7), "sodium_mg": p(2)},
	Units: map[string]float64{"taza": 125},
}
var milk = Ingredient{Nutrients: map[string]*float64{"kcal": p(61), "protein": p(3.15), "sugars": nil}, Units: map[string]float64{"ml": 1.03}}
var egg = Ingredient{Nutrients: map[string]*float64{"kcal": p(143), "protein": p(12.56)}, Units: map[string]float64{"pieza": 50}}

func TestGrams(t *testing.T) {
	cases := []struct {
		qty  float64
		unit string
		ing  Ingredient
		want float64
		ok   bool
	}{
		{2, "taza", flour, 250, true},        // household unit from the catalog
		{0.5, "kg", flour, 500, true},        // mass units need no catalog data
		{1, "cda", flour, 0, false},          // no "cda" and no density: unknown
		{1, "taza", milk, 247.2, true},       // volume via density (240 ml × 1.03)
		{4, "", egg, 200, true},              // no unit = pieces
		{250, "ml", Ingredient{}, 250, true}, // liquids default to water density
	}
	for _, c := range cases {
		got, ok := Grams(c.qty, c.unit, c.ing)
		if ok != c.ok || (ok && math.Abs(got-c.want) > 1e-9) {
			t.Errorf("Grams(%v %q) = %v,%v want %v,%v", c.qty, c.unit, got, ok, c.want, c.ok)
		}
	}
}

func TestCompute(t *testing.T) {
	lines := []Line{
		{Quantity: p(2), Unit: "taza", Ingredient: "flour", Text: "2 tazas de harina"},
		{Quantity: p(4), Ingredient: "egg", Text: "4 huevos"},
		{Quantity: p(1), Unit: "cda", Ingredient: "flour", Text: "1 cda de harina"}, // no equivalence
		{Quantity: p(100), Unit: "g", Text: "100 g de algo sin catálogo"},
		{Text: "sal al gusto"}, // not quantified: ignored
	}
	f := Compute(lines, map[string]Ingredient{"flour": flour, "egg": egg}, 4)
	if f.Quantified != 4 || f.Counted != 2 || len(f.Missing) != 2 || f.TotalGrams != 450 {
		t.Fatalf("%+v", f)
	}
	// kcal: 250 g × 3.64 + 200 g × 1.43 = 910 + 286 = 1196 → 299 per serving, 266 per 100 g
	if f.PerServing["kcal"] != 299 || f.Per100g["kcal"] != 266 {
		t.Fatalf("kcal %v / %v", f.PerServing["kcal"], f.Per100g["kcal"])
	}
	// protein: 25.825 + 25.12 = 50.945 → 12.7 per serving
	if f.PerServing["protein"] != 12.7 {
		t.Fatalf("protein %v", f.PerServing["protein"])
	}
	if got := Compute(lines, map[string]Ingredient{"flour": flour, "egg": egg}, 0); len(got.PerServing) != 0 || got.Per100g["kcal"] != 266 {
		t.Fatalf("no servings: %+v", got)
	}
	if got := Compute(nil, nil, 4); got.Counted != 0 || len(got.Per100g) != 0 {
		t.Fatalf("empty: %+v", got)
	}
}

func TestRescale(t *testing.T) {
	f := Rescale(Facts{PerServing: Values{"kcal": 300}, TotalGrams: 600}, 4)
	if f.Per100g["kcal"] != 200 {
		t.Fatal(f.Per100g)
	}
	if f := Rescale(Facts{PerServing: Values{"kcal": 300}}, 4); len(f.Per100g) != 0 {
		t.Fatal("no weight → no per 100 g")
	}
}

func TestMatcher(t *testing.T) {
	m := NewMatcher(map[string][]string{
		"nuez":    {"nuez", "Nuez"},
		"castill": {"nuez_de_castilla", "Nuez de Castilla"},
		"chile":   {"chile_guajillo", "Chile guajillo", "chiles guajillo"},
		"seca":    {"carne_seca", "Carne seca / Machacado"},
		"ajo":     {"ajo", "Ajo"},
	})
	for text, want := range map[string]string{
		"1 taza de nuez de Castilla pelada": "castill",
		"1 taza de nueces":                  "nuez",
		"4 chiles guajillo, desvenados":     "chile",
		"100 g de machacado":                "seca",
		"2 dientes de ajo":                  "ajo",
		"6 chiles guajillos":                "chile",
		"1 cabeza de ajonjolí":              "", // no partial-word matches
	} {
		if got := m.Match(text); got != want {
			t.Errorf("Match(%q) = %q, want %q", text, got, want)
		}
	}
}
