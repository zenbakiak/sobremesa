package main

import (
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/pocketbase/pocketbase/core"
)

// Taxonomy management (issue #152, taxonomy.go).

const (
	taxURL  = "/api/collections/taxonomies/records"
	termURL = "/api/collections/terms/records"
)

func es(name string) map[string]string { return map[string]string{"es": name} }

// taxonomy and term create records directly (no API rules), with a key.
func (e *env) taxonomy(key string) *core.Record {
	e.t.Helper()
	col, _ := e.app.FindCollectionByNameOrId("taxonomies")
	r := core.NewRecord(col)
	r.Load(map[string]any{"key": key, "name": es(key)})
	if err := e.app.Save(r); err != nil {
		e.t.Fatal(err)
	}
	return r
}

func (e *env) term(tax *core.Record, key, parent string) *core.Record {
	e.t.Helper()
	col, _ := e.app.FindCollectionByNameOrId("terms")
	r := core.NewRecord(col)
	r.Load(map[string]any{"taxonomy": tax.Id, "key": key, "name": es("Término " + key), "parent": parent, "active": true})
	if err := e.app.Save(r); err != nil {
		e.t.Fatal(err)
	}
	return r
}

func TestTaxonomyKeyAndSort(t *testing.T) {
	e := newEnv(t)
	var maxSort int
	e.app.DB().NewQuery("SELECT MAX(sort) FROM taxonomies").Row(&maxSort)

	a := e.must(e.do("admin", "POST", taxURL, map[string]any{"name": es("Técnica de cocción"), "multiple": true}), 200)
	if a.str("key") != "tecnica_de_coccion" || a.Body["sort"] != float64(maxSort+1) {
		t.Fatalf("new taxonomy: key %q sort %v, want tecnica_de_coccion %d", a.str("key"), a.Body["sort"], maxSort+1)
	}
	b := e.must(e.do("admin", "POST", taxURL, map[string]any{"name": es("Técnica de cocción"), "sort": 0}), 200)
	if b.str("key") != "tecnica_de_coccion_2" || b.Body["sort"] != float64(0) {
		t.Fatalf("same name: key %q sort %v, want tecnica_de_coccion_2 and the sort sent", b.str("key"), b.Body["sort"])
	}
	if r := e.do("editor", "POST", taxURL, map[string]any{"name": es("Otra")}); r.Status != 400 && r.Status != 403 {
		t.Fatalf("editor creating a taxonomy: %d", r.Status)
	}

	// terms: unique within their taxonomy, last of it by default
	t1 := e.must(e.do("admin", "POST", termURL, map[string]any{"taxonomy": a.str("id"), "name": es("Al vapor (olla)")}), 200)
	t2 := e.must(e.do("admin", "POST", termURL, map[string]any{"taxonomy": a.str("id"), "name": es("Al vapor (olla)")}), 200)
	t3 := e.must(e.do("admin", "POST", termURL, map[string]any{"taxonomy": b.str("id"), "name": es("Al vapor (olla)")}), 200)
	if t1.str("key") != "al_vapor_olla" || t2.str("key") != "al_vapor_olla_2" || t3.str("key") != "al_vapor_olla" {
		t.Fatalf("term keys %q %q %q", t1.str("key"), t2.str("key"), t3.str("key"))
	}
	if t1.Body["sort"] != float64(1) || t2.Body["sort"] != float64(2) {
		t.Fatalf("term sorts %v %v, want 1 2", t1.Body["sort"], t2.Body["sort"])
	}
	// a sent key is kept
	if r := e.must(e.do("admin", "POST", termURL, map[string]any{"taxonomy": a.str("id"), "key": "propia", "name": es("X")}), 200); r.str("key") != "propia" {
		t.Fatalf("sent key: %q", r.str("key"))
	}
	// long names fit the field, suffix included
	long := strings.Repeat("Mole poblano ", 6)
	l1 := e.must(e.do("admin", "POST", termURL, map[string]any{"taxonomy": a.str("id"), "name": es(long)}), 200).str("key")
	l2 := e.must(e.do("admin", "POST", termURL, map[string]any{"taxonomy": a.str("id"), "name": es(long)}), 200).str("key")
	if len(l1) > 60 || len(l2) > 60 || !strings.HasSuffix(l2, "_2") || strings.HasSuffix(l1, "_") || l1 == l2 {
		t.Fatalf("long keys %q %q", l1, l2)
	}
	// names with nothing usable fall back
	if k := e.must(e.do("admin", "POST", termURL, map[string]any{"taxonomy": a.str("id"), "name": es("¿?")}), 200).str("key"); k != "termino" {
		t.Fatalf("fallback key %q", k)
	}

	// the key and a term's taxonomy never change; the rest does
	e.must(e.do("admin", "PATCH", taxURL+"/"+a.str("id"), map[string]any{"key": "otra"}), 400)
	e.must(e.do("admin", "PATCH", termURL+"/"+t1.str("id"), map[string]any{"key": "otra"}), 400)
	// t2's key is free in b: only the hook, not the unique index, can refuse this
	if r := e.must(e.do("admin", "PATCH", termURL+"/"+t2.str("id"), map[string]any{"taxonomy": b.str("id")}), 400); !strings.Contains(r.Raw, "validation_taxonomy_fixed") {
		t.Fatalf("taxonomy change: %s", r.Raw)
	}
	r := e.must(e.do("admin", "PATCH", termURL+"/"+t1.str("id"), map[string]any{"name": es("Vapor"), "sort": 9,
		"meta": map[string]any{"synonyms": []string{"vaporera"}}}), 200)
	if r.str("key") != "al_vapor_olla" || r.Body["sort"] != float64(9) {
		t.Fatalf("edited term: %s", r.Raw)
	}
	if r := e.must(e.do("admin", "PATCH", taxURL+"/"+a.str("id"), map[string]any{"name": es("Cocción"), "description": "Cómo", "multiple": false}), 200); r.str("key") != "tecnica_de_coccion" {
		t.Fatalf("edited taxonomy: %s", r.Raw)
	}
}

func TestTaxonomyDeleteGuards(t *testing.T) {
	e := newEnv(t)
	tax := e.taxonomy("prueba")
	inRecipe, inNote, inIngredient, parent, unused := e.term(tax, "receta", ""), e.term(tax, "nota", ""), e.term(tax, "ingrediente", ""), e.term(tax, "padre", ""), e.term(tax, "libre", "")
	child := e.term(tax, "hijo", parent.Id)
	e.recipe("author", map[string]any{"title": "Archivada", "status": "archived", "terms": []string{inRecipe.Id}})
	e.note("reader", map[string]any{"title": "Nota", "terms": []string{inNote.Id}})
	ing, _ := e.app.FindRecordById("ingredients", e.ingredientID("huevo"))
	ing.Set("category", inIngredient.Id)
	if err := e.app.Save(ing); err != nil {
		t.Fatal(err)
	}

	for _, term := range []*core.Record{inRecipe, inNote, inIngredient, parent} {
		r := e.must(e.do("admin", "DELETE", termURL+"/"+term.Id, nil), 400)
		if !strings.Contains(r.str("message"), "en uso") {
			t.Fatalf("%s: %s", term.GetString("key"), r.Raw)
		}
	}
	e.must(e.do("admin", "DELETE", termURL+"/"+unused.Id, nil), 204)
	e.must(e.do("admin", "DELETE", termURL+"/"+child.Id, nil), 204)
	e.must(e.do("admin", "DELETE", termURL+"/"+parent.Id, nil), 204) // no children left

	r := e.must(e.do("admin", "DELETE", taxURL+"/"+tax.Id, nil), 400)
	if !strings.Contains(r.str("message"), "tiene términos") {
		t.Fatalf("taxonomy with terms: %s", r.Raw)
	}
	e.must(e.do("admin", "DELETE", taxURL+"/"+e.taxonomy("vacia").Id, nil), 204)
}

func TestTermMove(t *testing.T) {
	e := newEnv(t)
	tax, other := e.taxonomy("prueba"), e.taxonomy("otra")
	from, to, keep := e.term(tax, "origen", ""), e.term(tax, "destino", ""), e.term(tax, "aparte", "")
	child := e.term(tax, "hijo", from.Id)
	grandchild := e.term(tax, "nieto", child.Id)
	foreign := e.term(other, "ajeno", "")

	both := e.recipe("author", map[string]any{"title": "Publicada", "status": "published", "terms": []string{from.Id, to.Id, keep.Id}})
	draft := e.recipe("author2", map[string]any{"title": "Borrador", "terms": []string{keep.Id, from.Id}})
	untouched := e.recipe("author", map[string]any{"title": "Sin origen", "terms": []string{keep.Id}})
	note := e.note("reader", map[string]any{"title": "Nota", "status": "published", "terms": []string{to.Id, from.Id}})
	ing, _ := e.app.FindRecordById("ingredients", e.ingredientID("huevo"))
	ing.Set("category", from.Id)
	if err := e.app.Save(ing); err != nil {
		t.Fatal(err)
	}
	idx, err := e.app.FindFirstRecordByData("recipe_index", "recipe", both.Id)
	if err != nil {
		t.Fatal(err)
	}
	idx.Set("vector", []float64{1, 0})
	if err := e.app.Save(idx); err != nil {
		t.Fatal(err)
	}
	both, note = e.reload(both), e.reload(note)

	url := "/api/sobremesa/terms/" + from.Id + "/move"
	for _, who := range []string{"", "reader", "author", "editor"} {
		e.must(e.do(who, "POST", url, map[string]any{"to": to.Id}), 403)
	}
	e.must(e.do("admin", "POST", url, map[string]any{"to": from.Id}), 400)
	e.must(e.do("admin", "POST", url, map[string]any{}), 400)
	e.must(e.do("admin", "POST", url, map[string]any{"to": foreign.Id}), 400)
	e.must(e.do("admin", "POST", url, map[string]any{"to": grandchild.Id}), 400)
	e.must(e.do("admin", "POST", url, map[string]any{"to": "noexiste123456"}), 400)
	e.must(e.do("admin", "POST", "/api/sobremesa/terms/noexiste123456/move", map[string]any{"to": to.Id}), 404)
	if got := e.reload(draft).GetStringSlice("terms"); len(got) != 2 || got[1] != from.Id {
		t.Fatalf("a refused move changed a recipe: %v", got)
	}

	r := e.must(e.do("admin", "POST", url, map[string]any{"to": to.Id}), 200)
	if r.Raw != `{"recipes":2,"notes":1,"ingredients":1,"children":1}` {
		t.Fatalf("move response: %s", r.Raw)
	}
	// the stored JSON, not GetStringSlice (it drops duplicates when reading)
	rawTerms := func(table, id string) string {
		var raw string
		if err := e.app.DB().NewQuery("SELECT terms FROM " + table + " WHERE id = {:id}").Bind(map[string]any{"id": id}).Row(&raw); err != nil {
			t.Fatal(err)
		}
		return raw
	}
	if got := rawTerms("recipes", both.Id); got != `["`+to.Id+`","`+keep.Id+`"]` {
		t.Fatalf("recipe that had both: %s", got)
	}
	if got := rawTerms("recipes", draft.Id); got != `["`+keep.Id+`","`+to.Id+`"]` {
		t.Fatalf("draft: %s", got)
	}
	if got := fmt.Sprint(e.reload(untouched).GetStringSlice("terms")); got != fmt.Sprint([]string{keep.Id}) {
		t.Fatalf("untouched: %s", got)
	}
	if got := rawTerms("notes", note.Id); got != `["`+to.Id+`"]` {
		t.Fatalf("note: %v", got)
	}
	if e.reload(ing).GetString("category") != to.Id || e.reload(child).GetString("parent") != to.Id || e.reload(grandchild).GetString("parent") != child.Id {
		t.Fatal("ingredient category or child term not moved")
	}
	// nothing else changes: no editorial flow, no save hooks
	for _, pair := range [][2]*core.Record{{both, e.reload(both)}, {note, e.reload(note)}} {
		before, after := pair[0], pair[1]
		for _, f := range []string{"status", "published_at", "author", "slug", "updated"} {
			if before.GetString(f) != after.GetString(f) {
				t.Fatalf("%s %s changed: %q → %q", before.Collection().Name, f, before.GetString(f), after.GetString(f))
			}
		}
	}
	// the search index has the new terms and waits for the worker
	idx = e.reload(idx)
	if idx.GetString("vector") != "null" && idx.GetString("vector") != "" {
		t.Fatalf("vector not cleared: %s", idx.GetString("vector"))
	}
	if !strings.Contains(idx.GetString("text"), "Término destino") || strings.Contains(idx.GetString("text"), "Término origen") {
		t.Fatalf("embedded text: %q", idx.GetString("text"))
	}
	// the source is now unused and can go
	e.must(e.do("admin", "DELETE", termURL+"/"+from.Id, nil), 204)
}

// A move purges what the moved records feed, like their saves would.
func TestTermMovePurgesCache(t *testing.T) {
	cf := startFakeCloudflare(t)
	e, _ := cacheEnv(t, cf, nil)
	tax := e.taxonomy("prueba")
	from, to := e.term(tax, "origen", ""), e.term(tax, "destino", "")
	r := e.recipe("author", map[string]any{"title": "Publicada", "status": "published", "terms": []string{from.Id}})
	// creating them purged these tags already: let those purges land, then forget them
	cf.waitFor(t, "tags", "recipe:"+r.Id)
	time.Sleep(100 * time.Millisecond)
	cf.mu.Lock()
	cf.calls = nil
	cf.mu.Unlock()
	e.must(e.do("admin", "POST", "/api/sobremesa/terms/"+from.Id+"/move", map[string]any{"to": to.Id}), 200)
	// recipe:<id> also comes from the reindex (recipe_index); profile:<author> only from the recipe itself
	cf.waitFor(t, "tags", "recipe:"+r.Id)
	cf.waitFor(t, "tags", "profile:"+r.GetString("author"))
	cf.waitFor(t, "tags", "taxonomy")
}

func TestTermUsage(t *testing.T) {
	e := newEnv(t)
	tax := e.taxonomy("prueba")
	a, b, unused := e.term(tax, "a", ""), e.term(tax, "b", ""), e.term(tax, "libre", "")
	e.term(tax, "hijo1", a.Id)
	e.term(tax, "hijo2", a.Id)
	e.recipe("author", map[string]any{"title": "Uno", "status": "published", "terms": []string{a.Id, b.Id}})
	e.recipe("author", map[string]any{"title": "Dos", "status": "archived", "terms": []string{a.Id}})
	e.note("reader", map[string]any{"title": "Nota", "terms": []string{b.Id}})
	ing, _ := e.app.FindRecordById("ingredients", e.ingredientID("huevo"))
	ing.Set("category", b.Id)
	if err := e.app.Save(ing); err != nil {
		t.Fatal(err)
	}

	const url = "/api/sobremesa/terms/usage"
	for _, who := range []string{"", "reader", "author", "editor"} {
		e.must(e.do(who, "GET", url, nil), 403)
	}
	r := e.must(e.do("admin", "GET", url, nil), 200)
	for id, want := range map[string]string{
		a.Id:      `map[children:2 ingredients:0 notes:0 recipes:2]`,
		b.Id:      `map[children:0 ingredients:1 notes:1 recipes:1]`,
		unused.Id: `map[children:0 ingredients:0 notes:0 recipes:0]`,
	} {
		if got := fmt.Sprint(r.Body[id]); got != want {
			t.Fatalf("usage of %s: %s, want %s", id, got, want)
		}
	}
	var terms int
	e.app.DB().NewQuery("SELECT COUNT(*) FROM terms").Row(&terms)
	if len(r.Body) != terms {
		t.Fatalf("usage lists %d terms, there are %d", len(r.Body), terms)
	}
}

func TestTermClear(t *testing.T) {
	e := newEnv(t)
	tax := e.taxonomy("prueba")
	gone, first, second := e.term(tax, "quitado", ""), e.term(tax, "primero", ""), e.term(tax, "segundo", "")
	child := e.term(tax, "hijo", gone.Id)

	published := e.recipe("author", map[string]any{"title": "Publicada", "status": "published", "terms": []string{first.Id, gone.Id, second.Id}})
	draft := e.recipe("author2", map[string]any{"title": "Borrador", "terms": []string{gone.Id}})
	untouched := e.recipe("author", map[string]any{"title": "Sin el término", "terms": []string{second.Id, first.Id}})
	note := e.note("reader", map[string]any{"title": "Nota", "status": "published", "terms": []string{second.Id, gone.Id}})
	ing, _ := e.app.FindRecordById("ingredients", e.ingredientID("huevo"))
	ing.Set("category", gone.Id)
	if err := e.app.Save(ing); err != nil {
		t.Fatal(err)
	}
	idx, err := e.app.FindFirstRecordByData("recipe_index", "recipe", published.Id)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(idx.GetString("text"), "Término quitado") {
		t.Fatalf("embedded text before: %q", idx.GetString("text"))
	}
	idx.Set("vector", []float64{1, 0})
	if err := e.app.Save(idx); err != nil {
		t.Fatal(err)
	}
	published, note = e.reload(published), e.reload(note)
	// the stored JSON, not GetStringSlice (it drops duplicates and hides bad JSON when reading)
	rawTerms := func(table, id string) string {
		var raw string
		if err := e.app.DB().NewQuery("SELECT terms FROM " + table + " WHERE id = {:id}").Bind(map[string]any{"id": id}).Row(&raw); err != nil {
			t.Fatal(err)
		}
		return raw
	}
	untouchedBefore := rawTerms("recipes", untouched.Id)

	url := "/api/sobremesa/terms/" + gone.Id + "/clear"
	for _, who := range []string{"", "reader", "author", "editor"} {
		e.must(e.do(who, "POST", url, nil), 403)
	}
	e.must(e.do("admin", "POST", "/api/sobremesa/terms/noexiste123456/clear", nil), 404)
	if got := rawTerms("recipes", draft.Id); got != `["`+gone.Id+`"]` {
		t.Fatalf("a refused clear changed a recipe: %s", got)
	}

	r := e.must(e.do("admin", "POST", url, nil), 200)
	if r.Raw != `{"recipes":2,"notes":1}` {
		t.Fatalf("clear response: %s", r.Raw)
	}
	for _, c := range []struct{ table, id, want string }{
		{"recipes", published.Id, `["` + first.Id + `","` + second.Id + `"]`},
		{"recipes", draft.Id, `[]`},
		{"recipes", untouched.Id, untouchedBefore},
		{"notes", note.Id, `["` + second.Id + `"]`},
	} {
		if got := rawTerms(c.table, c.id); got != c.want {
			t.Fatalf("%s %s: %s, want %s", c.table, c.id, got, c.want)
		}
	}
	if e.reload(ing).GetString("category") != gone.Id || e.reload(child).GetString("parent") != gone.Id {
		t.Fatal("clear touched the ingredient's category or the child term")
	}
	// nothing else changes: no editorial flow, no save hooks
	for _, pair := range [][2]*core.Record{{published, e.reload(published)}, {note, e.reload(note)}} {
		before, after := pair[0], pair[1]
		for _, f := range []string{"status", "published_at", "author", "slug", "updated"} {
			if before.GetString(f) != after.GetString(f) {
				t.Fatalf("%s %s changed: %q → %q", before.Collection().Name, f, before.GetString(f), after.GetString(f))
			}
		}
	}
	// the search index drops the term and waits for the worker
	idx = e.reload(idx)
	if idx.GetString("vector") != "null" && idx.GetString("vector") != "" {
		t.Fatalf("vector not cleared: %s", idx.GetString("vector"))
	}
	if text := idx.GetString("text"); strings.Contains(text, "Término quitado") || !strings.Contains(text, "Término primero") {
		t.Fatalf("embedded text: %q", text)
	}
	// no recipe or note uses it now
	u := e.must(e.do("admin", "GET", "/api/sobremesa/terms/usage", nil), 200)
	if got := fmt.Sprint(u.Body[gone.Id]); got != `map[children:1 ingredients:1 notes:0 recipes:0]` {
		t.Fatalf("usage after clear: %s", got)
	}
	// {} works too, and with nothing left to clear changes nothing
	if r := e.must(e.do("admin", "POST", url, map[string]any{}), 200); r.Raw != `{"recipes":0,"notes":0}` {
		t.Fatalf("second clear: %s", r.Raw)
	}
}

// A clear purges what the rewritten records and the term feed, like their saves would.
func TestTermClearPurgesCache(t *testing.T) {
	cf := startFakeCloudflare(t)
	e, _ := cacheEnv(t, cf, nil)
	tax := e.taxonomy("prueba")
	term := e.term(tax, "quitado", "")
	r := e.recipe("author", map[string]any{"title": "Publicada", "status": "published", "terms": []string{term.Id}})
	// creating them purged these tags already: let those purges land, then forget them
	cf.waitFor(t, "tags", "recipe:"+r.Id)
	cf.waitFor(t, "tags", "taxonomy")
	time.Sleep(100 * time.Millisecond)
	cf.mu.Lock()
	cf.calls = nil
	cf.mu.Unlock()
	e.must(e.do("admin", "POST", "/api/sobremesa/terms/"+term.Id+"/clear", nil), 200)
	// recipe:<id> also comes from the reindex (recipe_index); profile:<author> only from the recipe itself
	cf.waitFor(t, "tags", "recipe:"+r.Id)
	cf.waitFor(t, "tags", "profile:"+r.GetString("author"))
	cf.waitFor(t, "tags", "taxonomy")
}
