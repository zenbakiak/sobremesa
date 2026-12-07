package main

import (
	"net/http"
	"strings"
	"testing"
)

// Role and ownership rules (API rules in migrations/collections.json + hooks in recipes.go).

func TestSignupIsAlwaysAuthor(t *testing.T) {
	e := newEnv(t)
	e.must(e.do("", "POST", "/api/collections/users/records", map[string]any{
		"email": "nueva@test.mx", "password": "secreto123", "passwordConfirm": "secreto123", "name": "Nueva", "role": "admin",
	}), 200)
	// read from the database: the response hides role from an anonymous caller (profiles.go)
	u, err := e.app.FindAuthRecordByEmail("users", "nueva@test.mx")
	if err != nil {
		t.Fatal(err)
	}
	if u.GetString("role") != "author" {
		t.Fatalf("role = %q, want author", u.GetString("role"))
	}
}

func TestSignupDefaultsLocaleToSpanish(t *testing.T) {
	e := newEnv(t)
	for email, want := range map[string]string{"sin@test.mx": "es", "con@test.mx": "en"} {
		body := map[string]any{"email": email, "password": "secreto123", "passwordConfirm": "secreto123", "name": "Nueva"}
		if want == "en" {
			body["locale"] = "en"
		}
		e.must(e.do("", "POST", "/api/collections/users/records", body), 200)
		u, err := e.app.FindAuthRecordByEmail("users", email)
		if err != nil {
			t.Fatal(err)
		}
		if got := u.GetString("locale"); got != want {
			t.Fatalf("%s: locale = %q, want %q", email, got, want)
		}
	}
}

func TestOnlyAdminChangesRoles(t *testing.T) {
	e := newEnv(t)
	author := e.users["author"].Id
	e.must(e.do("author", "PATCH", "/api/collections/users/records/"+author, map[string]any{"role": "admin"}), 403)
	e.must(e.do("editor", "PATCH", "/api/collections/users/records/"+author, map[string]any{"role": "editor"}), 404) // not their record
	e.must(e.do("author", "PATCH", "/api/collections/users/records/"+author, map[string]any{"bio": "cocinera"}), 200)
	r := e.must(e.do("admin", "PATCH", "/api/collections/users/records/"+author, map[string]any{"role": "editor"}), 200)
	if r.str("role") != "editor" {
		t.Fatal(r.Raw)
	}
}

func TestEmailsStayPrivate(t *testing.T) {
	e := newEnv(t)
	r := e.must(e.do("", "GET", "/api/collections/users/records/"+e.users["author"].Id, nil), 200)
	if _, ok := r.Body["email"]; ok && r.str("email") != "" {
		t.Fatalf("anonymous saw an email: %s", r.Raw)
	}
}

func TestRecipeVisibility(t *testing.T) {
	e := newEnv(t)
	draft := e.recipe("author", map[string]any{"title": "Borrador"})
	review := e.recipe("author", map[string]any{"title": "En revisión", "status": "in_review"})
	pub := e.recipe("author", map[string]any{"title": "Publicada", "status": "published"})

	cases := []struct {
		as      string
		id      string
		visible bool
	}{
		{"", pub.Id, true}, {"", draft.Id, false}, {"", review.Id, false},
		{"reader", draft.Id, false},
		{"author", draft.Id, true}, {"author2", draft.Id, false}, {"author2", review.Id, false},
		{"editor", draft.Id, true}, {"editor", review.Id, true}, {"admin", draft.Id, true},
	}
	for _, c := range cases {
		want := http.StatusNotFound
		if c.visible {
			want = http.StatusOK
		}
		if got := e.do(c.as, "GET", "/api/collections/recipes/records/"+c.id, nil).Status; got != want {
			t.Errorf("%q viewing %s: %d, want %d", c.as, c.id, got, want)
		}
	}
	if got := e.must(e.do("", "GET", "/api/collections/recipes/records", nil), 200).titles(); len(got) != 1 || got[0] != "Publicada" {
		t.Fatalf("anonymous list = %v", got)
	}
}

func TestWhoCanCreateRecipes(t *testing.T) {
	e := newEnv(t)
	body := func(author string) map[string]any {
		return map[string]any{"title": "Cabrito", "author": e.users[author].Id}
	}
	e.must(e.do("", "POST", "/api/collections/recipes/records", body("author")), 400)
	e.must(e.do("reader", "POST", "/api/collections/recipes/records", body("reader")), 400)
	e.must(e.do("author", "POST", "/api/collections/recipes/records", body("author2")), 400) // impersonation
	r := e.must(e.do("author", "POST", "/api/collections/recipes/records", body("author")), 200)
	if r.str("status") != "draft" {
		t.Fatalf("default status = %q", r.str("status"))
	}
}

func TestEditorialWorkflow(t *testing.T) {
	e := newEnv(t)
	me := e.users["author"].Id
	e.must(e.do("author", "POST", "/api/collections/recipes/records",
		map[string]any{"title": "Atajo", "author": me, "status": "published"}), 403)

	id := e.apiDraft("author", "Glorias")
	url := "/api/collections/recipes/records/" + id
	e.must(e.do("author", "PATCH", url, e.complete()), 200)

	e.must(e.do("author", "PATCH", url, map[string]any{"status": "published"}), 403) // draft → published
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "in_review"}), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "published"}), 403) // in_review → published
	e.must(e.do("author2", "PATCH", url, map[string]any{"title": "Mías"}), 404)      // someone else's
	e.must(e.do("author", "PATCH", url, map[string]any{"author": e.users["author2"].Id}), 404)

	r := e.must(e.do("editor", "PATCH", url, map[string]any{"status": "published"}), 200)
	if r.str("published_at") == "" {
		t.Fatal("published_at not set")
	}
	e.must(e.do("author", "PATCH", url, map[string]any{"title": "Glorias de Linares"}), 403) // only drafts are edited
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "draft"}), 200)             // unpublish to edit
	e.must(e.do("author", "PATCH", url, map[string]any{"title": "Glorias de Linares"}), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "archived"}), 200) // draft → archived
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "draft"}), 200)
}

func TestReturnWithReviewNote(t *testing.T) {
	e := newEnv(t)
	r := e.recipe("author", map[string]any{"title": "Machacado", "status": "in_review"})
	e.must(e.do("editor", "PATCH", "/api/collections/recipes/records/"+r.Id,
		map[string]any{"status": "draft", "review_note": "Faltan cantidades"}), 200)
	got := e.must(e.do("author", "GET", "/api/collections/recipes/records/"+r.Id, nil), 200)
	if got.str("status") != "draft" || got.str("review_note") != "Faltan cantidades" {
		t.Fatal(got.Raw)
	}
}

func TestDeleteRecipes(t *testing.T) {
	e := newEnv(t)
	draft := e.recipe("author", map[string]any{"title": "Borrador"})
	pub := e.recipe("author", map[string]any{"title": "Publicada", "status": "published"})
	e.must(e.do("author2", "DELETE", "/api/collections/recipes/records/"+draft.Id, nil), 404)
	e.must(e.do("author", "DELETE", "/api/collections/recipes/records/"+pub.Id, nil), 404)
	e.must(e.do("editor", "DELETE", "/api/collections/recipes/records/"+pub.Id, nil), 404)
	e.must(e.do("author", "DELETE", "/api/collections/recipes/records/"+draft.Id, nil), 204)
	e.must(e.do("admin", "DELETE", "/api/collections/recipes/records/"+pub.Id, nil), 204)
}

func TestTaxonomyIsAdminOnly(t *testing.T) {
	e := newEnv(t)
	tax := e.termID("season", "navidad_mx")
	seasonTax, _ := e.app.FindFirstRecordByData("taxonomies", "key", "season")
	body := map[string]any{"taxonomy": seasonTax.Id, "key": "feria_del_cabrito", "name": map[string]string{"es": "Feria del cabrito"}, "active": true}

	e.must(e.do("", "GET", "/api/collections/terms/records/"+tax, nil), 200) // public read
	e.must(e.do("editor", "POST", "/api/collections/terms/records", body), 400)
	e.must(e.do("editor", "PATCH", "/api/collections/terms/records/"+tax, map[string]any{"active": false}), 404)
	e.must(e.do("admin", "POST", "/api/collections/terms/records", body), 200)
	e.must(e.do("admin", "PATCH", "/api/collections/terms/records/"+tax, map[string]any{"active": false}), 200)
	e.must(e.do("editor", "POST", "/api/collections/taxonomies/records", map[string]any{"key": "x", "name": map[string]string{"es": "X"}}), 400)
	e.must(e.do("admin", "POST", "/api/collections/taxonomies/records", map[string]any{"key": "tecnica", "name": map[string]string{"es": "Técnica"}}), 200)

	// hidden (migrations/9l): visible by default, public to read, only admins change it
	taxURL := "/api/collections/taxonomies/records/" + seasonTax.Id
	if r := e.must(e.do("", "GET", taxURL, nil), 200); r.Body["hidden"] != false {
		t.Fatalf("hidden = %v, want false", r.Body["hidden"])
	}
	for _, as := range []string{"", "author", "editor"} {
		e.must(e.do(as, "PATCH", taxURL, map[string]any{"hidden": true}), 404)
	}
	if r := e.must(e.do("admin", "PATCH", taxURL, map[string]any{"hidden": true}), 200); r.Body["hidden"] != true {
		t.Fatalf("admin could not hide the taxonomy: %s", r.Raw)
	}
}

func TestIngredientCatalogPermissions(t *testing.T) {
	e := newEnv(t)
	id := e.ingredientID("cebolla")
	url := "/api/collections/ingredients/records/" + id
	e.must(e.do("author", "PATCH", url, map[string]any{"aliases": []string{"cebolla blanca"}}), 404)
	e.must(e.do("editor", "PATCH", url, map[string]any{"aliases": []string{"cebolla blanca"}}), 200)
	e.must(e.do("editor", "DELETE", url, nil), 404)
	e.must(e.do("author", "POST", "/api/collections/ingredients/records", map[string]any{"key": "nopal", "name": map[string]string{"es": "Nopal"}}), 400)
	e.must(e.do("editor", "POST", "/api/collections/ingredients/records", map[string]any{"key": "nopal", "name": map[string]string{"es": "Nopal"}}), 200)
}

func TestImportsArePrivate(t *testing.T) {
	e := newEnv(t)
	me := e.users["author"].Id
	up := func(as, user string, extra map[string]string) res {
		f := map[string]string{"user": user}
		for k, v := range extra {
			f[k] = v
		}
		return e.do(as, "POST", "/api/collections/imports/records",
			multipartForm(f, "file", "receta.md", "text/markdown", []byte("# Receta")))
	}
	e.must(up("reader", e.users["reader"].Id, nil), 400)
	e.must(up("author", e.users["author2"].Id, nil), 400)              // someone else's
	e.must(up("author", me, map[string]string{"status": "done"}), 400) // client can't set status
	imp := e.must(up("author", me, nil), 200)
	if imp.str("status") != "pending" {
		t.Fatalf("status = %q, want pending", imp.str("status"))
	}
	url := "/api/collections/imports/records/" + imp.str("id")
	e.must(e.do("author2", "GET", url, nil), 404)
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "done"}), 403) // only the worker (superuser) updates

	file := "/api/files/" + imp.str("collectionId") + "/" + imp.str("id") + "/" + imp.str("file")
	e.must(e.do("author", "GET", file, nil), 404) // protected: needs a file token
	ftok := e.must(e.do("author", "POST", "/api/files/token", nil), 200).str("token")
	e.must(e.do("", "GET", file+"?token="+ftok, nil), 200)
}

func TestSearchIndexIsInternal(t *testing.T) {
	e := newEnv(t)
	e.recipe("author", map[string]any{"title": "Publicada", "status": "published"})
	for _, as := range []string{"", "author", "admin"} {
		r := e.do(as, "GET", "/api/collections/recipe_index/records", nil)
		if r.Status != 403 {
			t.Errorf("%q listing recipe_index: %d, want 403", as, r.Status)
		}
	}
}

func TestUpsertAdmin(t *testing.T) {
	e := newEnv(t)
	if err := upsertAdmin(e.app, "ana@test.mx", "primera123"); err != nil {
		t.Fatal(err)
	}
	if err := upsertAdmin(e.app, "ana@test.mx", "segunda123"); err != nil { // second run updates
		t.Fatal(err)
	}
	r := e.must(e.do("", "POST", "/api/collections/users/auth-with-password",
		map[string]any{"identity": "ana@test.mx", "password": "segunda123"}), 200)
	if role := r.Body["record"].(map[string]any)["role"]; role != "admin" {
		t.Fatalf("role = %v", role)
	}
}

// Criterion 5 of PRD-22: the shared cache never shows an anonymous visitor what only a session may read, even
// right after the author read it, and unpublishing hides it at once (caching.go).
func TestCachedReadsKeepVisibility(t *testing.T) {
	e, _ := cacheEnv(t, nil, nil)
	pub := e.recipe("author", map[string]any{"title": "Publicada", "status": "published"})
	draft := e.recipe("author", map[string]any{"title": "Borrador"})
	shown := e.note("author", map[string]any{"recipe": pub.Id, "kind": "memory", "title": "Pública", "status": "published"})
	private := e.note("author", map[string]any{"recipe": pub.Id, "kind": "memory", "title": "Privada"})

	recipes, notes := "/api/collections/recipes/records", "/api/collections/notes/records"
	cases := []struct {
		url    string
		titles []string // anonymous list; nil = a view that must be 404
	}{
		{recipes, []string{"Publicada"}},
		{recipes + "?expand=author", []string{"Publicada"}},
		{recipes + "/" + draft.Id, nil},
		{notes, []string{"Pública"}},
		{notes + "?expand=recipe", []string{"Pública"}},
		{notes + "/" + private.Id, nil},
	}
	for _, c := range cases {
		e.must(e.do("author", "GET", c.url, nil), 200) // she sees her drafts…
		for _, want := range []string{"miss", "hit"} { // …the cache never hands them on
			got := e.do("", "GET", c.url, nil)
			if c.titles == nil {
				e.must(got, 404)
				continue
			}
			e.must(got, 200)
			xcache(t, got, want)
			if titles := got.titles(); !equal(titles, c.titles) {
				t.Fatalf("anonymous %s (%s) = %v, want %v", c.url, want, titles, c.titles)
			}
		}
	}
	e.must(e.do("", "GET", recipes+"/"+pub.Id, nil), 200)
	e.must(e.do("", "GET", notes+"/"+shown.Id, nil), 200)

	pub.Set("status", "archived")
	if err := e.app.Save(pub); err != nil {
		t.Fatal(err)
	}
	e.must(e.do("", "GET", recipes+"/"+pub.Id, nil), 404)
	if got := e.must(e.do("", "GET", recipes, nil), 200); len(got.items()) != 0 {
		t.Fatalf("archived recipe still listed: %s", got.Raw)
	}
	shown.Set("status", "archived")
	if err := e.app.Save(shown); err != nil {
		t.Fatal(err)
	}
	e.must(e.do("", "GET", notes+"/"+shown.Id, nil), 404)
}

// PRD-24 (migrations/9o): moderators (editor) create, edit and delete hero slides, FAQ categories and questions like
// admins; collaborators (author) and anonymous can't. Legal pages, taxonomy and mail settings stay admin only.
func TestModeratorsManageHomeAndFaqs(t *testing.T) {
	e := newEnv(t)
	editor := e.users["editor"].Id

	// Hero slides: create (author forced to the editor), edit an inactive one, delete.
	slide := e.must(e.do("editor", "POST", heroURL, heroForm(map[string]string{"content": "Hola", "active": "false"})), 200)
	if slide.str("author") != editor {
		t.Fatalf("slide author %q, want the editor", slide.str("author"))
	}
	one := heroURL + "/" + slide.str("id")
	if r := e.must(e.do("editor", "PATCH", one, map[string]any{"content": "editado"}), 200); r.str("content") != "editado" {
		t.Fatalf("editor edit: %s", r.Raw)
	}
	for _, as := range []string{"", "author"} {
		if r := e.do(as, "POST", heroURL, heroForm(nil)); r.Status != 400 && r.Status != 403 {
			t.Fatalf("%q created a slide: %d", as, r.Status)
		}
		if r := e.do(as, "PATCH", one, map[string]any{"content": "x"}); r.Status != 403 && r.Status != 404 {
			t.Fatalf("%q edited a slide: %d", as, r.Status)
		}
		if r := e.do(as, "DELETE", one, nil); r.Status != 403 && r.Status != 404 {
			t.Fatalf("%q deleted a slide: %d", as, r.Status)
		}
	}
	e.must(e.do("editor", "DELETE", one, nil), 204)

	// FAQ categories and questions.
	cat := e.must(e.do("editor", "POST", faqCatURL, map[string]any{"name": "Del moderador"}), 200)
	catOne := faqCatURL + "/" + cat.str("id")
	if cat.str("author") != editor {
		t.Fatalf("category author %q, want the editor", cat.str("author"))
	}
	e.must(e.do("editor", "PATCH", catOne, map[string]any{"name": "Del moderador 2"}), 200)
	q := e.must(e.do("editor", "POST", faqURL, map[string]any{"question": "¿Y?", "answer": "Sí.", "category": cat.str("id"), "active": false}), 200)
	qOne := faqURL + "/" + q.str("id")
	e.must(e.do("editor", "PATCH", qOne, map[string]any{"answer": "No."}), 200)
	for _, as := range []string{"", "author"} {
		if r := e.do(as, "POST", faqCatURL, map[string]any{"name": "x"}); r.Status != 400 && r.Status != 403 {
			t.Fatalf("%q created a category: %d", as, r.Status)
		}
		if r := e.do(as, "POST", faqURL, map[string]any{"question": "¿x?", "answer": "x", "category": cat.str("id")}); r.Status != 400 && r.Status != 403 {
			t.Fatalf("%q created a question: %d", as, r.Status)
		}
		for _, u := range []string{catOne, qOne} {
			if r := e.do(as, "PATCH", u, map[string]any{"name": "x", "question": "x"}); r.Status != 403 && r.Status != 404 {
				t.Fatalf("%q edited %s: %d", as, u, r.Status)
			}
			if r := e.do(as, "DELETE", u, nil); r.Status != 403 && r.Status != 404 {
				t.Fatalf("%q deleted %s: %d", as, u, r.Status)
			}
		}
	}
	e.must(e.do("editor", "DELETE", qOne, nil), 204)
	e.must(e.do("editor", "DELETE", catOne, nil), 204)

	// Still admin only: legal pages, taxonomy, mail settings.
	page := e.must(e.do("", "GET", legalBySlug("aviso-de-privacidad"), nil), 200).items()[0]["id"].(string)
	e.must(e.do("editor", "POST", legalURL, map[string]any{"slug": "cookies", "title": "Cookies"}), 400)
	e.must(e.do("editor", "PATCH", legalURL+"/"+page, map[string]any{"body": "otro"}), 404)
	e.must(e.do("editor", "DELETE", legalURL+"/"+page, nil), 404)
	season, _ := e.app.FindFirstRecordByData("taxonomies", "key", "season")
	e.must(e.do("editor", "POST", "/api/collections/taxonomies/records", map[string]any{"key": "x", "name": map[string]string{"es": "X"}}), 400)
	e.must(e.do("editor", "PATCH", "/api/collections/taxonomies/records/"+season.Id, map[string]any{"hidden": true}), 404)
	e.must(e.do("editor", "PATCH", "/api/collections/terms/records/"+e.termID("season", "navidad_mx"), map[string]any{"active": false}), 404)
	mail, err := e.app.FindFirstRecordByFilter("mail_settings", "")
	if err != nil {
		t.Fatal(err)
	}
	e.must(e.do("editor", "PATCH", "/api/collections/mail_settings/records/"+mail.Id, map[string]any{"template": "carta"}), 404)
}

// Only an admin renames a recipe's slug (the admin drawer); the new one must be slugified and free (recipes.go).
func TestOnlyAdminRenamesRecipeSlug(t *testing.T) {
	e := newEnv(t)
	e.recipe("author", map[string]any{"title": "Glorias", "slug": "glorias", "status": "published"})
	r := e.recipe("author", map[string]any{"title": "Cabrito", "slug": "cabrito", "status": "published"})
	draft := e.recipe("author", map[string]any{"title": "Machacado", "slug": "machacado"})
	url := "/api/collections/recipes/records/" + r.Id
	published := e.reload(r).GetString("published_at")

	e.must(e.do("editor", "PATCH", url, map[string]any{"slug": "cabrito-al-pastor"}), 403)
	e.must(e.do("author", "PATCH", "/api/collections/recipes/records/"+draft.Id, map[string]any{"slug": "machacado-con-huevo"}), 403)
	for _, bad := range []string{"", "Cabrito", "cabrito al pastor", "cabrito-", "-cabrito", "cabrito--pastor", "cabrito_pastor", "jalapeño", strings.Repeat("a", 221)} {
		got := e.must(e.do("admin", "PATCH", url, map[string]any{"slug": bad}), 400)
		if code := fieldCode(got, "slug"); code != "invalid_slug" {
			t.Errorf("slug %q: code %q, want invalid_slug: %s", bad, code, got.Raw)
		}
	}
	got := e.must(e.do("admin", "PATCH", url, map[string]any{"slug": "glorias"}), 400)
	if code := fieldCode(got, "slug"); code != "slug_taken" {
		t.Fatalf("taken slug: code %q: %s", code, got.Raw)
	}
	// resending its own slug (the whole form) is no change, for anyone who may edit
	e.must(e.do("editor", "PATCH", url, map[string]any{"slug": "cabrito", "title": "Cabrito asado"}), 200)
	e.must(e.do("admin", "PATCH", url, map[string]any{"slug": "cabrito"}), 200)

	got = e.must(e.do("admin", "PATCH", url, map[string]any{"slug": "cabrito-al-pastor-2"}), 200)
	saved := e.reload(r)
	if got.str("slug") != "cabrito-al-pastor-2" || saved.GetString("slug") != "cabrito-al-pastor-2" ||
		saved.GetString("status") != "published" || saved.GetString("published_at") != published {
		t.Fatalf("after renaming: slug %q, status %q, published_at %v (was %v)", saved.GetString("slug"),
			saved.GetString("status"), saved.GetString("published_at"), published)
	}
}

// fieldCode is the validation code a 400 gives for one field (data.<field>.code).
func fieldCode(r res, field string) string {
	data, _ := r.Body["data"].(map[string]any)
	f, _ := data[field].(map[string]any)
	code, _ := f["code"].(string)
	return code
}
