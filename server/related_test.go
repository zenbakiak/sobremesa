package main

import "testing"

// GET /api/sobremesa/recipes/{id}/related and the term colour.

func relatedFixture(t *testing.T) (*env, map[string]string) {
	e := newEnv(t)
	nl, oaxaca, party := e.termID("region", "nuevo_leon"), e.termID("region", "oaxaca"), e.termID("occasion", "party")
	ids := map[string]string{}
	for _, r := range []struct {
		title, status, published string
		terms                    []string
	}{
		{"Glorias", "published", "2026-01-01 00:00:00.000Z", []string{nl, party}},
		{"Reciente sin nada", "published", "2026-05-01 00:00:00.000Z", []string{oaxaca}},
		{"Cabrito", "published", "2026-02-01 00:00:00.000Z", []string{nl, e.termID("dish_type", "main_dish")}},
		{"Empanadas", "published", "2026-03-01 00:00:00.000Z", []string{nl, party, e.termID("dish_type", "dessert")}},
		{"Fiesta vieja", "published", "2025-12-01 00:00:00.000Z", []string{party}},
		{"Borrador NL", "draft", "", []string{nl, party}},
	} {
		fields := map[string]any{"title": r.title, "status": r.status, "terms": r.terms}
		if r.published != "" {
			fields["published_at"] = r.published
		}
		ids[r.title] = e.recipe("author", fields).Id
	}
	return e, ids
}

func (e *env) related(id, query string) res {
	e.t.Helper()
	return e.must(e.do("", "GET", "/api/sobremesa/recipes/"+id+"/related"+query, nil), 200)
}

func TestRelated(t *testing.T) {
	e, ids := relatedFixture(t)

	e.must(e.do("", "GET", "/api/sobremesa/recipes/"+ids["Borrador NL"]+"/related", nil), 404)
	e.must(e.do("", "GET", "/api/sobremesa/recipes/nope/related", nil), 404)

	// Without embeddings: Empanadas shares region + occasion (0.2), Cabrito only region (0.1), the oldest
	// one only occasion (0.1), the newest one nothing; the draft and Glorias itself never appear.
	// Each bonus alone moves its recipe above the newest one, so dropping either breaks the order.
	r := e.related(ids["Glorias"], "?limit=12")
	if got, want := r.titles(), []string{"Empanadas", "Cabrito", "Fiesta vieja", "Reciente sin nada"}; !equal(got, want) {
		t.Fatalf("order: %v, want %v", got, want)
	}
	if got := e.related(ids["Glorias"], "").titles(); len(got) != 3 {
		t.Fatalf("default limit: %v", got)
	}
	if got := e.related(ids["Glorias"], "?limit=1").titles(); !equal(got, []string{"Empanadas"}) {
		t.Fatalf("limit=1: %v", got)
	}

	// Label: first dish_type term, with its colour; null without one.
	dessert, _ := e.app.FindRecordById("terms", e.termID("dish_type", "dessert"))
	dessert.Set("color", "#983511")
	if err := e.app.Save(dessert); err != nil {
		t.Fatal(err)
	}
	items := e.related(ids["Glorias"], "").items()
	label, _ := items[0]["label"].(map[string]any)
	name, _ := label["name"].(map[string]any)
	if label["key"] != "dessert" || label["color"] != "#983511" || name["es"] != "Postre" || name["en"] != "Dessert" {
		t.Fatalf("label: %v", items[0]["label"])
	}
	if l, _ := items[1]["label"].(map[string]any); l["color"] != "" || l["key"] != "main_dish" {
		t.Fatalf("label without colour: %v", items[1]["label"])
	}
	if items[2]["label"] != nil {
		t.Fatalf("no dish_type should be null: %v", items[2]["label"])
	}
	// No label from an inactive value, nor from dish_type when its taxonomy is hidden.
	dessert.Set("active", false)
	if err := e.app.Save(dessert); err != nil {
		t.Fatal(err)
	}
	if l := e.related(ids["Glorias"], "").items()[0]["label"]; l != nil {
		t.Fatalf("inactive term label: %v", l)
	}
	dishType, _ := e.app.FindFirstRecordByData("taxonomies", "key", "dish_type")
	dishType.Set("hidden", true)
	if err := e.app.Save(dishType); err != nil {
		t.Fatal(err)
	}
	if l := e.related(ids["Glorias"], "").items()[1]["label"]; l != nil {
		t.Fatalf("hidden taxonomy label: %v", l)
	}
	if items[0]["cover"] != "" || items[0]["collectionId"] != "sm_recipes" || items[0]["slug"] == "" {
		t.Fatalf("item: %v", items[0])
	}

	// Embeddings: similarity outweighs a shared term.
	for title, v := range map[string][]float32{"Glorias": {1, 0}, "Reciente sin nada": {1, 0}, "Empanadas": {0, 1}} {
		vectors.set(ids[title], v)
	}
	if got := e.related(ids["Glorias"], "").titles(); !equal(got, []string{"Reciente sin nada", "Empanadas", "Cabrito"}) {
		t.Fatalf("with vectors: %v", got)
	}
}

func TestRelatedNoScoreFallsBackToNewest(t *testing.T) {
	e := newEnv(t)
	solo := e.recipe("author", map[string]any{"title": "Solo", "status": "published", "published_at": "2026-01-01 00:00:00.000Z"}).Id
	e.recipe("author", map[string]any{"title": "Vieja", "status": "published", "published_at": "2026-02-01 00:00:00.000Z"})
	e.recipe("author", map[string]any{"title": "Nueva", "status": "published", "published_at": "2026-03-01 00:00:00.000Z"})
	if got := e.related(solo, "").titles(); !equal(got, []string{"Nueva", "Vieja"}) {
		t.Fatalf("fallback: %v", got)
	}
}

func TestTermColorValidated(t *testing.T) {
	e := newEnv(t)
	soup, _ := e.app.FindRecordById("terms", e.termID("dish_type", "soup"))
	soup.Set("color", "rojo")
	if err := e.app.Save(soup); err == nil {
		t.Fatal(`color "rojo" was accepted`)
	}
	soup.Set("color", "#A1b2C3")
	if err := e.app.Save(soup); err != nil {
		t.Fatalf("valid colour rejected: %v", err)
	}
}
