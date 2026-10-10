package main

import (
	"net/http"
	"testing"
)

// Role and ownership rules (API rules in migrations/collections.json + hooks in recipes.go).

func TestSignupIsAlwaysAuthor(t *testing.T) {
	e := newEnv(t)
	r := e.must(e.do("", "POST", "/api/collections/users/records", map[string]any{
		"email": "nueva@test.mx", "password": "secreto123", "passwordConfirm": "secreto123", "name": "Nueva", "role": "admin",
	}), 200)
	if r.str("role") != "author" {
		t.Fatalf("role = %q, want author", r.str("role"))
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

	id := e.must(e.do("author", "POST", "/api/collections/recipes/records",
		map[string]any{"title": "Glorias", "author": me}), 200).str("id")
	url := "/api/collections/recipes/records/" + id

	e.must(e.do("author", "PATCH", url, map[string]any{"status": "published"}), 403) // draft → published
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "in_review"}), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "published"}), 403) // in_review → published
	e.must(e.do("author2", "PATCH", url, map[string]any{"title": "Mías"}), 404)      // someone else's
	e.must(e.do("author", "PATCH", url, map[string]any{"author": e.users["author2"].Id}), 404)

	r := e.must(e.do("editor", "PATCH", url, map[string]any{"status": "published"}), 200)
	if r.str("published_at") == "" {
		t.Fatal("published_at not set")
	}
	e.must(e.do("author", "PATCH", url, map[string]any{"title": "Glorias de Linares"}), 200) // edit after publishing
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "draft"}), 403)             // published → draft
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "archived"}), 200)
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

func TestNotes(t *testing.T) {
	e := newEnv(t)
	draft := e.recipe("author", map[string]any{"title": "Borrador"})
	pub := e.recipe("author", map[string]any{"title": "Publicada", "status": "published"})
	note := func(recipe, author string) map[string]any {
		return map[string]any{"recipe": recipe, "author": e.users[author].Id, "kind": "poem", "title": "Oda"}
	}
	e.must(e.do("author2", "POST", "/api/collections/notes/records", note(pub.Id, "author2")), 400) // not their recipe
	e.must(e.do("author", "POST", "/api/collections/notes/records", note(draft.Id, "author")), 200)
	e.must(e.do("author", "POST", "/api/collections/notes/records", note(pub.Id, "author")), 200)

	if n := len(e.must(e.do("", "GET", "/api/collections/notes/records", nil), 200).items()); n != 1 {
		t.Fatalf("anonymous sees %d notes, want 1 (only the published recipe's)", n)
	}
	if n := len(e.must(e.do("author", "GET", "/api/collections/notes/records", nil), 200).items()); n != 2 {
		t.Fatalf("author sees %d notes, want 2", n)
	}
	e.must(e.do("admin", "DELETE", "/api/collections/recipes/records/"+pub.Id, nil), 204)
	if n := len(e.must(e.do("author", "GET", "/api/collections/notes/records", nil), 200).items()); n != 1 {
		t.Fatalf("notes not cascade-deleted with their recipe: %d left", n)
	}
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
