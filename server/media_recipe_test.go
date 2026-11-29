package main

import (
	"slices"
	"testing"
)

// Extra photos of a recipe's story (PRD-18): media items with a recipe instead of a note
// (migrations/9g_media_recipe.go + oneParent / recipeMediaLimits in notes.go + resolveTarget in stats.go).

func (e *env) recipePhoto(as, recipe string, data []byte) res {
	e.t.Helper()
	return e.do(as, "POST", mediaURL, multipartForm(map[string]string{"recipe": recipe, "alt": "La familia"},
		"file", "f.jpg", "image/jpeg", data))
}

func TestRecipeMediaCreate(t *testing.T) {
	e := newEnv(t)
	draft := e.recipe("author", map[string]any{"title": "Cabrito"})
	photo := fileOf("jpg", 1000)

	e.must(e.recipePhoto("", draft.Id, photo), 400)
	e.must(e.recipePhoto("author2", draft.Id, photo), 400)
	e.must(e.recipePhoto("editor", draft.Id, photo), 400) // creating is the author's, like the rest of the recipe
	first := e.must(e.recipePhoto("author", draft.Id, photo), 200)
	if first.str("recipe") != draft.Id || first.str("note") != "" || first.str("file") == "" {
		t.Fatal(first.Raw)
	}
	e.must(e.recipePhoto("author", draft.Id, photo), 200)
	e.must(e.recipePhoto("author", draft.Id, photo), 200)
	r := e.must(e.recipePhoto("author", draft.Id, photo), 400)
	if !slices.Equal(errorFields(r), []string{"file"}) {
		t.Fatalf("the 4th should name file: %s", r.Raw)
	}

	// Only drafts take photos.
	for _, status := range []string{"in_review", "published"} {
		other := e.recipe("author", map[string]any{"title": "Otra " + status, "status": status})
		e.must(e.recipePhoto("author", other.Id, photo), 400)
	}

	// Only JPG, PNG or WebP of up to 2 MB (the content counts, not the name).
	fresh := e.recipe("author", map[string]any{"title": "Machacado"})
	for name, data := range map[string][]byte{
		"too big": fileOf("jpg", 2*mb+1),
		"pdf":     pdf,
		"gif":     []byte("GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\xff\xff\xff!\xf9\x04\x01\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;"),
	} {
		r := e.must(e.recipePhoto("author", fresh.Id, data), 400)
		if !slices.Equal(errorFields(r), []string{"file"}) {
			t.Fatalf("%s: the 400 should name file: %s", name, r.Raw)
		}
	}
	e.must(e.recipePhoto("author", fresh.Id, fileOf("jpg", 2*mb)), 200)
}

func TestMediaNoteOrRecipe(t *testing.T) {
	e := newEnv(t)
	draft := e.recipe("author", map[string]any{"title": "Cabrito"})
	n := e.note("author", map[string]any{"title": "Recuerdo"})
	photo := fileOf("jpg", 1000)
	r := e.must(e.do("author", "POST", mediaURL, multipartForm(map[string]string{"note": n.Id, "recipe": draft.Id},
		"file", "f.jpg", "image/jpeg", photo)), 400)
	if !slices.Equal(errorFields(r), []string{"note", "recipe"}) {
		t.Fatalf("both: %s", r.Raw)
	}
	e.must(e.do("author", "POST", mediaURL, multipartForm(map[string]string{"title": "Sin dueño"}, "file", "f.jpg", "image/jpeg", photo)), 400)
	// Superusers skip the API rules; the hook still refuses.
	e.worker()
	r = e.must(e.do("worker", "POST", mediaURL, multipartForm(map[string]string{"note": n.Id, "recipe": draft.Id},
		"file", "f.jpg", "image/jpeg", photo)), 400)
	if !slices.Equal(errorFields(r), []string{"note", "recipe"}) {
		t.Fatalf("both: %s", r.Raw)
	}
	e.must(e.do("worker", "POST", mediaURL, multipartForm(nil, "file", "f.jpg", "image/jpeg", photo)), 400)

	m := e.must(e.recipePhoto("author", draft.Id, photo), 200).str("id")
	e.must(e.do("worker", "PATCH", mediaURL+"/"+m, map[string]any{"note": n.Id}), 400)
	e.must(e.do("worker", "PATCH", mediaURL+"/"+m, map[string]any{"recipe": ""}), 400)
}

func TestRecipeMediaVisibility(t *testing.T) {
	e := newEnv(t)
	r := e.recipe("author", map[string]any{"title": "Cabrito"})
	id := e.must(e.recipePhoto("author", r.Id, fileOf("jpg", 1000)), 200).str("id")
	url := mediaURL + "/" + id
	list := mediaURL + "?filter=recipe='" + r.Id + "'"

	for _, as := range []string{"", "reader", "author2"} {
		e.must(e.do(as, "GET", url, nil), 404)
		if n := len(e.must(e.do(as, "GET", list, nil), 200).items()); n != 0 {
			t.Fatalf("%q lists %d draft photos", as, n)
		}
	}
	for _, as := range []string{"author", "editor", "admin"} {
		e.must(e.do(as, "GET", url, nil), 200)
	}

	// A draft note's media stay hidden: with no recipe, `recipe.author = @request.auth.id` must not let anonymous in.
	n := e.note("author", map[string]any{"title": "Recuerdo"})
	doc := e.must(e.upload("author", n.Id, "p.pdf", "application/pdf", pdf, nil), 200).str("id")
	e.must(e.do("", "GET", mediaURL+"/"+doc, nil), 404)
	e.must(e.do("", "PATCH", mediaURL+"/"+doc, map[string]any{"title": "x"}), 404)
	e.must(e.do("", "DELETE", mediaURL+"/"+doc, nil), 404)

	r.Set("status", "published")
	if err := e.app.Save(r); err != nil {
		t.Fatal(err)
	}
	e.must(e.do("", "GET", url, nil), 200)
	if n := len(e.must(e.do("", "GET", list, nil), 200).items()); n != 1 {
		t.Fatalf("anonymous lists %d published photos", n)
	}
}

func TestRecipeMediaUpdateDelete(t *testing.T) {
	e := newEnv(t)
	r := e.recipe("author", map[string]any{"title": "Cabrito"})
	photo := fileOf("jpg", 1000)
	up := func() string { return e.must(e.recipePhoto("author", r.Id, photo), 200).str("id") }
	a, b, c := up(), up(), up()

	e.must(e.do("author", "PATCH", mediaURL+"/"+a, map[string]any{"description": "Mi abuela", "sort": 2}), 200)
	for _, as := range []string{"", "reader", "author2"} {
		e.must(e.do(as, "PATCH", mediaURL+"/"+a, map[string]any{"description": "x"}), 404)
		e.must(e.do(as, "DELETE", mediaURL+"/"+a, nil), 404)
	}
	// recipe doesn't change in update, not even to another of the author's drafts
	other := e.recipe("author", map[string]any{"title": "Otra"})
	e.must(e.do("author", "PATCH", mediaURL+"/"+a, map[string]any{"recipe": other.Id}), 404)
	e.must(e.do("editor", "PATCH", mediaURL+"/"+a, map[string]any{"recipe": other.Id}), 404)
	e.must(e.do("author", "PATCH", mediaURL+"/"+a, map[string]any{"recipe": r.Id, "title": "Igual"}), 200)
	e.must(e.do("author", "DELETE", mediaURL+"/"+c, nil), 204)

	// Out of draft the author no longer touches them; editors and admins do.
	r.Set("status", "published")
	if err := e.app.Save(r); err != nil {
		t.Fatal(err)
	}
	e.must(e.do("author", "PATCH", mediaURL+"/"+a, map[string]any{"description": "x"}), 404)
	e.must(e.do("author", "DELETE", mediaURL+"/"+a, nil), 404)
	e.must(e.do("editor", "PATCH", mediaURL+"/"+a, map[string]any{"description": "Corregida"}), 200)
	e.must(e.do("admin", "PATCH", mediaURL+"/"+b, map[string]any{"description": "Corregida"}), 200)
	e.must(e.do("editor", "DELETE", mediaURL+"/"+a, nil), 204)
	e.must(e.do("admin", "DELETE", mediaURL+"/"+b, nil), 204)

	// Moved from the dashboard to a recipe that has 3 already: 400.
	e.worker()
	full := e.recipe("author", map[string]any{"title": "Llena"})
	for range 3 {
		e.must(e.recipePhoto("author", full.Id, photo), 200)
	}
	extra := e.must(e.recipePhoto("author", other.Id, photo), 200).str("id")
	e.must(e.do("worker", "PATCH", mediaURL+"/"+extra, map[string]any{"recipe": full.Id}), 400)
	// …and a note's PDF can't become a recipe photo.
	n := e.note("author", map[string]any{"title": "Recuerdo"})
	doc := e.must(e.upload("author", n.Id, "p.pdf", "application/pdf", pdf, nil), 200).str("id")
	e.must(e.do("worker", "PATCH", mediaURL+"/"+doc, map[string]any{"note": "", "recipe": other.Id}), 400)
	e.must(e.do("worker", "PATCH", mediaURL+"/"+extra, map[string]any{"description": "Sin mover"}), 200)

	// Deleting the recipe takes its photos.
	e.must(e.do("author", "DELETE", recipesURL+"/"+other.Id, nil), 204)
	if _, err := e.app.FindRecordById("media", extra); err == nil {
		t.Fatal("media not deleted with its recipe")
	}
}

// Story photos count as content of their recipe: hearts and views only while it's published.
func TestRecipeMediaStats(t *testing.T) {
	e := newEnv(t)
	pub := e.recipe("author", map[string]any{"title": "Cabrito"})
	draft := e.recipe("author", map[string]any{"title": "Borrador"})
	pm := e.must(e.recipePhoto("author", pub.Id, fileOf("jpg", 1000)), 200).str("id")
	dm := e.must(e.recipePhoto("author", draft.Id, fileOf("jpg", 1000)), 200).str("id")
	pub.Set("status", "published")
	if err := e.app.Save(pub); err != nil {
		t.Fatal(err)
	}
	like := func(target string) res {
		return e.doWith("", visitorHdr("ana"), "POST", "/api/sobremesa/like", map[string]any{"target": target, "liked": true})
	}
	if r := e.must(like("media/"+pm), 200); r.Body["likes"] != 1.0 {
		t.Fatal(r.Raw)
	}
	e.must(like("media/"+dm), 404)

	e.must(e.doWith("", visitorHdr("ana"), "POST", "/api/sobremesa/track",
		map[string]any{"event": "view", "targets": []string{"media/" + pm, "media/" + dm}}), 204)
	if got := e.counts("media/" + pm)["views"]; got != 1.0 {
		t.Fatalf("published photo views = %v", got)
	}
	if got := e.counts("media/" + dm)["views"]; got != 0.0 {
		t.Fatalf("draft photo views = %v", got)
	}
	// The owner sees the daily numbers of a draft's photo; someone else doesn't.
	e.must(e.do("author", "GET", "/api/sobremesa/stats/daily?targets=media/"+dm, nil), 200)
	e.must(e.do("author2", "GET", "/api/sobremesa/stats/daily?targets=media/"+dm, nil), 404)
}
