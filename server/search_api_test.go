package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"
)

// Hybrid search, the graph endpoint and the fields the server derives on save.

func (e *env) search(query url.Values) res {
	e.t.Helper()
	return e.must(e.do("", "GET", "/api/sobremesa/search?"+query.Encode(), nil), 200)
}

func searchFixture(t *testing.T) *env {
	e := newEnv(t)
	pollo, papa := e.ingredientID("pollo"), e.ingredientID("papa")
	e.recipe("author", map[string]any{
		"title": "Caldo de pollo", "status": "published", "difficulty": "easy", "summary": "Para días fríos",
		"terms":            []string{e.termID("dish_type", "soup"), e.termID("cuisine", "mexican")},
		"ingredient_lines": []any{line(1, "kg", pollo, "1 kg de pollo"), line(3, "", papa, "3 papas")},
	})
	e.recipe("author", map[string]any{
		"title": "Glorias de Linares", "status": "published", "difficulty": "intermediate",
		"summary": "Dulce de leche quemada con nuez",
		"terms":   []string{e.termID("dish_type", "dessert"), e.termID("region", "nuevo_leon"), e.termID("season", "navidad_mx")},
	})
	e.recipe("author", map[string]any{
		"title": "Pozole secreto", "status": "draft", // never in search results
		"terms": []string{e.termID("dish_type", "soup")},
	})
	return e
}

func TestSearchFullText(t *testing.T) {
	e := searchFixture(t)
	cases := map[string][]string{
		"caldo":            {"Caldo de pollo"},
		"CALDÓ":            {"Caldo de pollo"},     // case and accents
		"glor lina":        {"Glorias de Linares"}, // prefixes
		"nuez":             {"Glorias de Linares"}, // summary is indexed
		"papas":            {"Caldo de pollo"},     // ingredient lines are indexed
		"Navidad":          {"Glorias de Linares"}, // classification names are indexed
		"pozole":           {},                     // drafts are not searchable
		"chiles en nogada": {},
	}
	for q, want := range cases {
		if got := e.search(url.Values{"q": {q}}).titles(); !equal(got, want) {
			t.Errorf("q=%q: %v, want %v", q, got, want)
		}
	}
}

func TestSearchFilters(t *testing.T) {
	e := searchFixture(t)
	cases := []struct {
		query url.Values
		want  []string
	}{
		{url.Values{"terms": {"dish_type:soup"}}, []string{"Caldo de pollo"}},
		{url.Values{"terms": {"dish_type:soup,cuisine:mexican"}}, []string{"Caldo de pollo"}}, // AND across taxonomies
		{url.Values{"terms": {"dish_type:soup,cuisine:italian"}}, []string{}},
		{url.Values{"terms": {"dish_type:dessert,season:navidad_mx"}}, []string{"Glorias de Linares"}},
		{url.Values{"terms": {"season:no_existe"}}, []string{}},
		// OR inside a taxonomy, AND between taxonomies
		{url.Values{"terms": {"dish_type:soup,dish_type:dessert"}}, []string{"Glorias de Linares", "Caldo de pollo"}},
		{url.Values{"terms": {"dish_type:soup,dish_type:dessert,season:navidad_mx"}}, []string{"Glorias de Linares"}},
		{url.Values{"terms": {"dish_type:soup,dish_type:dessert,cuisine:mexican"}}, []string{"Caldo de pollo"}},
		{url.Values{"terms": {"dish_type:soup,dish_type:no_existe"}}, []string{"Caldo de pollo"}}, // unknown values are dropped
		{url.Values{"terms": {"dish_type:soup,season:no_existe"}}, []string{}},                    // …but a taxonomy with none known matches nothing
		{url.Values{"ingredients": {"pollo"}}, []string{"Caldo de pollo"}},
		{url.Values{"ingredients": {"pollo,papa"}}, []string{"Caldo de pollo"}},
		{url.Values{"ingredients": {"pollo,espinaca"}}, []string{}}, // all ingredients required
		{url.Values{"difficulty": {"intermediate"}}, []string{"Glorias de Linares"}},
		{url.Values{"q": {"caldo"}, "terms": {"dish_type:dessert"}}, []string{}}, // text and filters combine
	}
	for _, c := range cases {
		if got := e.search(c.query).titles(); !equal(got, c.want) {
			t.Errorf("%s: %v, want %v", c.query.Encode(), got, c.want)
		}
	}
}

func TestSearchPaginationAndExpand(t *testing.T) {
	e := newEnv(t)
	for _, title := range []string{"Uno", "Dos", "Tres"} {
		e.recipe("author", map[string]any{"title": title, "status": "published", "terms": []string{e.termID("dish_type", "soup")}})
	}
	p1 := e.search(url.Values{"perPage": {"2"}})
	p2 := e.search(url.Values{"perPage": {"2"}, "page": {"2"}})
	if len(p1.items()) != 2 || p1.Body["hasMore"] != true || len(p2.items()) != 1 || p2.Body["hasMore"] != false {
		t.Fatalf("page1 %v hasMore=%v, page2 %v hasMore=%v", p1.titles(), p1.Body["hasMore"], p2.titles(), p2.Body["hasMore"])
	}
	first := p1.items()[0]
	exp := first["expand"].(map[string]any)
	if terms := exp["terms"].([]any); len(terms) != 1 || terms[0].(map[string]any)["key"] != "soup" {
		t.Fatalf("terms not expanded: %v", exp)
	}
	if author := exp["author"].(map[string]any); author["email"] != nil && author["email"] != "" {
		t.Fatalf("search leaked the author's email: %v", author)
	}
}

func TestSearchIndexFollowsEdits(t *testing.T) {
	e := searchFixture(t)
	r, _ := e.app.FindFirstRecordByData("recipes", "title", "Caldo de pollo")
	r.Set("title", "Consomé de gallina")
	if err := e.app.Save(r); err != nil {
		t.Fatal(err)
	}
	if got := e.search(url.Values{"q": {"consome"}}).titles(); !equal(got, []string{"Consomé de gallina"}) {
		t.Fatalf("after edit: %v", got)
	}
	if got := e.search(url.Values{"q": {"caldo"}}).titles(); len(got) != 0 {
		t.Fatalf("old title still indexed: %v", got)
	}
	if err := e.app.Delete(r); err != nil {
		t.Fatal(err)
	}
	if got := e.search(url.Values{"q": {"consome"}}).titles(); len(got) != 0 {
		t.Fatalf("deleted recipe still indexed: %v", got)
	}
}

// fakeWorker answers /embed with a fixed vector per query and records that it was called.
func fakeWorker(t *testing.T, vectors map[string][]float32) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var in struct{ Text string }
		json.NewDecoder(r.Body).Decode(&in)
		v, ok := vectors[in.Text]
		if !ok {
			http.Error(w, "unknown", 500)
			return
		}
		json.NewEncoder(w).Encode(map[string]any{"vector": v})
	}))
	t.Cleanup(srv.Close)
	t.Setenv("WORKER_URL", srv.URL)
}

func TestSearchSemantic(t *testing.T) {
	e := searchFixture(t)
	caldo, _ := e.app.FindFirstRecordByData("recipes", "title", "Caldo de pollo")
	glorias, _ := e.app.FindFirstRecordByData("recipes", "title", "Glorias de Linares")
	// The worker would store these after embedding each recipe.
	for id, v := range map[string][]float32{caldo.Id: {1, 0, 0}, glorias.Id: {0, 1, 0}} {
		idx, _ := e.app.FindFirstRecordByData("recipe_index", "recipe", id)
		idx.Set("vector", v)
		if err := e.app.Save(idx); err != nil {
			t.Fatal(err)
		}
	}
	fakeWorker(t, map[string][]float32{"postre tradicional": {0.1, 0.9, 0}, "sopa calientita": {0.95, 0.05, 0}})

	// No shared words with any recipe: only the vectors can find them.
	if got := e.search(url.Values{"q": {"postre tradicional"}}).titles(); !equal(got, []string{"Glorias de Linares"}) {
		t.Fatalf("semantic: %v", got)
	}
	if got := e.search(url.Values{"q": {"sopa calientita"}}).titles(); !equal(got, []string{"Caldo de pollo"}) {
		t.Fatalf("semantic: %v", got)
	}
	// Worker down: plain full-text keeps working.
	t.Setenv("WORKER_URL", "http://127.0.0.1:1")
	if got := e.search(url.Values{"q": {"caldo"}}).titles(); !equal(got, []string{"Caldo de pollo"}) {
		t.Fatalf("fallback: %v", got)
	}
	// Editing a recipe clears its vector so the worker re-embeds it.
	caldo.Set("summary", "Receta nueva")
	e.app.Save(caldo)
	idx, _ := e.app.FindFirstRecordByData("recipe_index", "recipe", caldo.Id)
	if raw := idx.GetString("vector"); raw != "" && raw != "null" {
		t.Fatalf("vector not cleared after edit: %s", raw)
	}
}

func TestGraph(t *testing.T) {
	e := searchFixture(t)
	r := e.must(e.do("", "GET", "/api/sobremesa/graph", nil), 200)

	recipes := r.Body["recipes"].([]any)
	if len(recipes) != 2 {
		t.Fatalf("graph has %d recipes, want the 2 published ones", len(recipes))
	}
	terms := map[string]map[string]any{}
	for _, x := range r.Body["terms"].([]any) {
		term := x.(map[string]any)
		terms[term["taxonomy"].(string)+":"+term["key"].(string)] = term
	}
	for _, want := range []string{"dish_type:soup", "dish_type:dessert", "region:nuevo_leon", "season:navidad_mx", "ingredient:pollo", "ingredient:papa"} {
		if terms[want] == nil {
			t.Errorf("graph is missing %s", want)
		}
	}
	if terms["dish_type:main_dish"] != nil {
		t.Error("graph includes an unused term")
	}
	if id := terms["ingredient:pollo"]["id"].(string); id[:4] != "ing:" {
		t.Errorf("ingredient id %q lacks the ing: prefix", id)
	}
	taxs := []string{}
	for _, x := range r.Body["taxonomies"].([]any) {
		taxs = append(taxs, x.(map[string]any)["key"].(string))
	}
	if contains(taxs, "ingredient_category") || taxs[len(taxs)-1] != "ingredient" {
		t.Errorf("taxonomies = %v", taxs)
	}
}

func TestGraphIncludesParentTerms(t *testing.T) {
	e := newEnv(t)
	e.recipe("author", map[string]any{"title": "Cabrito", "status": "published",
		"terms": []string{e.addTerm("region", "monterrey", e.termID("region", "nuevo_leon")).Id}}) // a municipality
	r := e.must(e.do("", "GET", "/api/sobremesa/graph", nil), 200)
	keys := []string{}
	for _, x := range r.Body["terms"].([]any) {
		keys = append(keys, x.(map[string]any)["key"].(string))
	}
	if !contains(keys, "nuevo_leon") {
		t.Fatalf("parent region missing: %v", keys)
	}
}

// Each recipe counts its published notes (memories); drafts don't count and unpublished recipes stay out (PRD-12).
func TestGraphMemoryCounts(t *testing.T) {
	e := newEnv(t)
	withNotes := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	none := e.recipe("author", map[string]any{"title": "Machacado", "status": "published"})
	draft := e.recipe("author", map[string]any{"title": "Borrador"})
	e.note("author", map[string]any{"title": "Navidad", "recipe": withNotes.Id, "status": "published"})
	e.note("author2", map[string]any{"title": "La abuela", "recipe": withNotes.Id, "status": "published"})
	e.note("author", map[string]any{"title": "Pendiente", "recipe": withNotes.Id})
	e.note("author", map[string]any{"title": "Sin publicar", "recipe": draft.Id, "status": "published"})

	r := e.must(e.do("", "GET", "/api/sobremesa/graph", nil), 200)
	got := map[string]any{}
	for _, x := range r.Body["recipes"].([]any) {
		rec := x.(map[string]any)
		got[rec["id"].(string)] = rec["memories"]
	}
	if len(got) != 2 || got[withNotes.Id] != float64(2) || got[none.Id] != float64(0) {
		t.Fatalf("memories by recipe = %v (with notes %s, none %s)", got, withNotes.Id, none.Id)
	}
}

func TestDerivedFields(t *testing.T) {
	e := newEnv(t)
	pollo := e.ingredientID("pollo")
	a := e.recipe("author", map[string]any{"title": "Cabrito al Pastor", "ingredient_lines": []any{
		line(1, "kg", pollo, "1 kg de pollo"), line(1, "kg", pollo, "otro kilo"), map[string]any{"text": "sal al gusto"},
	}})
	b := e.recipe("author2", map[string]any{"title": "Cabrito al pastor"})
	if a.GetString("slug") != "cabrito-al-pastor" || b.GetString("slug") != "cabrito-al-pastor-2" {
		t.Fatalf("slugs %q %q", a.GetString("slug"), b.GetString("slug"))
	}
	if got := a.GetStringSlice("ingredients"); !equal(got, []string{pollo}) {
		t.Fatalf("ingredients = %v", got)
	}
	a.Set("title", "Otro título") // the slug is stable once set
	e.app.Save(a)
	if e.reload(a).GetString("slug") != "cabrito-al-pastor" {
		t.Fatal("slug changed with the title")
	}
}

func equal(a, b []string) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return false
		}
	}
	return true
}
