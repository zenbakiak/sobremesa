package main

import (
	"encoding/json"
	"testing"

	"github.com/labnl/sobremesa/server/nutrition"
	"github.com/pocketbase/pocketbase/core"
)

// Nutrition facts end to end: computed on save, manual override, propagation from the catalog.

func facts(t *testing.T, r *core.Record) nutrition.Facts {
	t.Helper()
	var f nutrition.Facts
	if err := r.UnmarshalJSONField("nutrition", &f); err != nil {
		t.Fatal(err)
	}
	return f
}

func TestSeededCatalog(t *testing.T) {
	e := newEnv(t)
	ings, _ := e.app.FindAllRecords("ingredients")
	if len(ings) < 50 {
		t.Fatalf("only %d ingredients seeded", len(ings))
	}
	for _, i := range ings {
		var n map[string]*float64
		i.UnmarshalJSONField("nutrients", &n)
		if n["kcal"] == nil {
			t.Errorf("%s has no kcal", i.GetString("key"))
		}
		if i.GetString("nutrition_source") == "" {
			t.Errorf("%s has no source", i.GetString("key"))
		}
	}
	flour, _ := e.app.FindFirstRecordByData("ingredients", "key", "harina_de_trigo")
	var n map[string]float64
	flour.UnmarshalJSONField("nutrients", &n)
	if n["kcal"] != 364 || n["protein"] != 10.33 { // USDA FDC #168894
		t.Fatalf("flour per 100 g = %v", n)
	}
	taxs, _ := e.app.FindAllRecords("taxonomies")
	if len(taxs) != 9 {
		t.Fatalf("%d taxonomies seeded, want 9", len(taxs))
	}
}

func TestNutritionComputedOnSave(t *testing.T) {
	e := newEnv(t)
	r := e.recipe("author", map[string]any{"title": "Machacado con huevo", "servings": 2, "ingredient_lines": []any{
		line(100, "g", e.ingredientID("carne_seca"), "100 g de machacado"),
		line(4, "", e.ingredientID("huevo"), "4 huevos"), // no unit: pieces (50 g each)
		line(1, "lata", "", "1 lata de algo"),            // not in the catalog
		map[string]any{"text": "sal al gusto"},           // no quantity: ignored
	}})
	f := facts(t, r)
	if f.Counted != 2 || f.Quantified != 3 || f.TotalGrams != 300 || len(f.Missing) != 1 {
		t.Fatalf("%+v", f)
	}
	// carne seca 153 kcal/100 g, egg 143 kcal/100 g: (153 + 286) / 2 servings
	if got := f.PerServing["kcal"]; got != 220 {
		t.Fatalf("kcal per serving = %v, want 220", got)
	}
	if got := f.Per100g["kcal"]; got != 146 {
		t.Fatalf("kcal per 100 g = %v, want 146", got)
	}
}

func TestNutritionManualOverride(t *testing.T) {
	e := newEnv(t)
	huevo := e.ingredientID("huevo")
	r := e.recipe("author", map[string]any{"title": "Huevos", "servings": 2,
		"ingredient_lines": []any{line(4, "", huevo, "4 huevos")}})
	url := "/api/collections/recipes/records/" + r.Id

	// The author types a value: it sticks, even when the ingredients change.
	e.must(e.do("author", "PATCH", url, map[string]any{
		"nutrition": map[string]any{"per_serving": map[string]any{"kcal": 150}, "total_g": 200}, "nutrition_manual": true,
	}), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"ingredient_lines": []any{line(8, "", huevo, "8 huevos")}}), 200)
	f := facts(t, e.reload(r))
	// per 100 g = manual 150 kcal × 2 servings over the current weight (8 eggs = 400 g)
	if f.PerServing["kcal"] != 150 || f.Per100g["kcal"] != 75 || f.TotalGrams != 400 {
		t.Fatalf("manual values not kept: %+v", f)
	}

	// "Recalcular desde ingredientes"
	e.must(e.do("author", "PATCH", url, map[string]any{"nutrition_manual": false}), 200)
	if got := facts(t, e.reload(r)).PerServing["kcal"]; got != 286 { // 8 × 50 g × 1.43 / 2
		t.Fatalf("recalculated kcal = %v, want 286", got)
	}
}

func TestNutritionFollowsCatalogEdits(t *testing.T) {
	e := newEnv(t)
	cebolla := e.ingredientID("cebolla")
	auto := e.recipe("author", map[string]any{"title": "Cebollas", "servings": 1,
		"ingredient_lines": []any{line(1, "", cebolla, "1 cebolla")}})
	manual := e.recipe("author", map[string]any{"title": "Fija", "servings": 1, "nutrition_manual": true,
		"nutrition": map[string]any{"per_serving": map[string]any{"kcal": 999}}, "ingredient_lines": []any{line(1, "", cebolla, "1 cebolla")}})
	before := facts(t, e.reload(auto)).PerServing["kcal"]

	// An editor fixes the weight of one onion: 110 g → 220 g.
	units, _ := json.Marshal(map[string]float64{"pieza": 220})
	e.must(e.do("editor", "PATCH", "/api/collections/ingredients/records/"+cebolla, map[string]any{"units": json.RawMessage(units)}), 200)

	if after := facts(t, e.reload(auto)).PerServing["kcal"]; after != before*2 {
		t.Fatalf("automatic recipe: %v → %v, want doubled", before, after)
	}
	if got := facts(t, e.reload(manual)).PerServing["kcal"]; got != 999 {
		t.Fatalf("manual recipe changed: %v", got)
	}
}

func TestNutritionLinksLinesWhenCatalogLearnsAName(t *testing.T) {
	e := newEnv(t)
	r := e.recipe("author", map[string]any{"title": "Machaca", "servings": 2, "ingredient_lines": []any{
		map[string]any{"quantity": 1, "unit": "taza", "text": "1 taza de machaca"}, // "machacado" is known, "machaca" isn't
		map[string]any{"quantity": 2, "unit": "lata", "text": "2 latas de chilorio"},
	}})
	if f := facts(t, e.reload(r)); f.Counted != 0 || len(f.Missing) != 2 {
		t.Fatalf("before: %+v", f)
	}

	// An editor adds the alias, and creates a new ingredient with its can weight.
	seca := e.ingredientID("carne_seca")
	e.must(e.do("editor", "PATCH", "/api/collections/ingredients/records/"+seca,
		map[string]any{"aliases": []string{"machacado", "carne seca", "machaca"}}), 200)
	e.must(e.do("editor", "POST", "/api/collections/ingredients/records", map[string]any{
		"key": "chilorio", "name": map[string]string{"es": "Chilorio"},
		"nutrients": map[string]float64{"kcal": 250}, "units": map[string]float64{"lata": 200},
	}), 200)

	f := facts(t, e.reload(r))
	if f.Counted != 2 || len(f.Missing) != 0 {
		t.Fatalf("after: %+v", f)
	}
	// carne seca: 1 taza = 70 g × 1.53 kcal/g; chilorio: 2 × 200 g × 2.5 kcal/g; over 2 servings
	if got := f.PerServing["kcal"]; got != 554 {
		t.Fatalf("kcal per serving = %v, want 554", got)
	}
}

func TestNutritionBackfillLinksText(t *testing.T) {
	e := newEnv(t)
	r := e.recipe("author", map[string]any{"title": "Viejita", "servings": 1, "ingredient_lines": []any{
		map[string]any{"quantity": 2, "unit": "taza", "text": "2 tazas de azúcar"},
		map[string]any{"quantity": 6, "text": "6 chiles poblanos"},
	}})
	m, err := nutrition.CatalogMatcher(e.app)
	if err != nil {
		t.Fatal(err)
	}
	if !nutrition.LinkLines(r, m) {
		t.Fatal("no lines linked")
	}
	if err := e.app.Save(r); err != nil {
		t.Fatal(err)
	}
	f := facts(t, e.reload(r))
	if f.Counted != 2 || len(f.Missing) != 0 {
		t.Fatalf("%+v", f)
	}
	ids := e.reload(r).GetStringSlice("ingredients")
	if !contains(ids, e.ingredientID("azucar")) || !contains(ids, e.ingredientID("chile_poblano")) {
		t.Fatalf("ingredients = %v", ids)
	}
}
