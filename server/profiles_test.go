package main

import (
	"fmt"
	"net/url"
	"slices"
	"strings"
	"testing"

	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/filesystem"
)

// Public profiles (profiles.go, migrations/9i_profile_favorites.go, PRD-17).

const usersURL = "/api/collections/users/records"

func TestUsersHideRoleAndLocale(t *testing.T) {
	e := newEnv(t)
	author := e.users["author"].Id
	r := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	n := e.note("author", map[string]any{"title": "Recuerdo", "status": "published"})

	// hidden: whether the caller sees role and locale of `author` in each kind of read
	reads := map[string]func(as string) map[string]any{
		"view": func(as string) map[string]any { return e.must(e.do(as, "GET", usersURL+"/"+author, nil), 200).Body },
		"list": func(as string) map[string]any {
			for _, it := range e.must(e.do(as, "GET", usersURL+"?perPage=50", nil), 200).items() {
				if it["id"] == author {
					return it
				}
			}
			t.Fatalf("%q: author not listed", as)
			return nil
		},
		"recipe expand": func(as string) map[string]any {
			b := e.must(e.do(as, "GET", "/api/collections/recipes/records/"+r.Id+"?expand=author", nil), 200).Body
			return b["expand"].(map[string]any)["author"].(map[string]any)
		},
		"note expand": func(as string) map[string]any {
			b := e.must(e.do(as, "GET", "/api/collections/notes/records/"+n.Id+"?expand=author", nil), 200).Body
			return b["expand"].(map[string]any)["author"].(map[string]any)
		},
	}
	for name, read := range reads {
		for as, sees := range map[string]bool{"": false, "author2": false, "editor": false, "author": true, "admin": true} {
			u := read(as)
			_, role := u["role"]
			_, locale := u["locale"]
			if role != sees || locale != sees {
				t.Errorf("%s as %q: role %v, locale %v, want %v: %v", name, as, role, locale, sees, u)
			}
			if u["name"] != "author" {
				t.Errorf("%s as %q: the name stays public: %v", name, as, u)
			}
		}
	}

	// nor can anyone but a superuser filter or sort by them, directly or through a relation
	e.memory("author", r, "Recuerdo con receta", "memory", "2026-01-01 10:00:00.000Z", nil)
	probes := []string{
		usersURL + "?filter=" + url.QueryEscape("role='admin'"),
		usersURL + "?filter=" + url.QueryEscape("locale='es'"),
		usersURL + "?sort=-role",
		usersURL + "?sort=locale",
		"/api/collections/recipes/records?filter=" + url.QueryEscape("author.role='author'"),
		"/api/collections/notes/records?filter=" + url.QueryEscape("recipe.author.role='author'"),
		"/api/collections/notes/records?sort=author.locale",
	}
	for _, probe := range probes {
		for _, as := range []string{"", "author2", "author", "admin"} {
			if r := e.do(as, "GET", probe, nil); r.Status != 400 {
				t.Errorf("%q %s: status %d, want 400: %s", as, probe, r.Status, r.Raw)
			}
		}
	}

	// signing in and refreshing still return the person's own role and locale
	login := e.must(e.do("", "POST", "/api/collections/users/auth-with-password",
		map[string]any{"identity": "author@test.mx", "password": "secreto123"}), 200)
	refresh := e.must(e.do("author", "POST", "/api/collections/users/auth-refresh", nil), 200)
	for _, b := range []map[string]any{login.Body, refresh.Body} {
		if u := b["record"].(map[string]any); u["role"] != "author" || u["locale"] != "es" {
			t.Fatalf("own role on login/refresh: %v", u)
		}
	}
}

// Rules and hooks still read role and locale although they are hidden fields, and their writes still go through.
func TestHiddenUserFieldsStillWork(t *testing.T) {
	e := newEnv(t)
	r := e.recipe("author", map[string]any{"title": "En revisión", "status": "in_review"})
	// API rules with @request.auth.role: editors see others' recipes in review, authors don't
	e.must(e.do("editor", "GET", "/api/collections/recipes/records/"+r.Id, nil), 200)
	e.must(e.do("author2", "GET", "/api/collections/recipes/records/"+r.Id, nil), 404)

	self := usersURL + "/" + e.users["author"].Id
	e.must(e.do("author", "PATCH", self, map[string]any{"role": "admin"}), 403)
	e.must(e.do("author", "PATCH", self, map[string]any{"locale": "en"}), 200)
	e.must(e.do("admin", "PATCH", self, map[string]any{"role": "editor"}), 200)
	u := e.reload(e.users["author"])
	if u.GetString("role") != "editor" || u.GetString("locale") != "en" {
		t.Fatalf("role %q, locale %q", u.GetString("role"), u.GetString("locale"))
	}
}

func TestShowFavoritesDefaultAndOwner(t *testing.T) {
	e := newEnv(t)
	for email, want := range map[string]bool{"sin@test.mx": true, "apagado@test.mx": false, "prendido@test.mx": true} {
		body := map[string]any{"email": email, "password": "secreto123", "passwordConfirm": "secreto123", "name": "Nueva"}
		switch email {
		case "apagado@test.mx":
			body["show_favorites"] = false
		case "prendido@test.mx":
			body["show_favorites"] = true
		}
		e.must(e.do("", "POST", usersURL, body), 200)
		u, err := e.app.FindAuthRecordByEmail("users", email)
		if err != nil {
			t.Fatal(err)
		}
		if u.GetBool("show_favorites") != want {
			t.Errorf("%s: show_favorites = %v, want %v", email, u.GetBool("show_favorites"), want)
		}
	}
	if !e.users["admin"].GetBool("show_favorites") { // created without the API
		t.Fatal("accounts created in Go should start with show_favorites on")
	}

	url := usersURL + "/" + e.users["author"].Id
	e.must(e.do("author2", "PATCH", url, map[string]any{"show_favorites": false}), 404)
	e.must(e.do("admin", "PATCH", url, map[string]any{"show_favorites": false}), 403)
	e.must(e.do("admin", "PATCH", url, map[string]any{"bio": "cocinera"}), 200) // admins still edit the rest
	e.must(e.do("author", "PATCH", url, map[string]any{"show_favorites": false}), 200)
	if e.reload(e.users["author"]).GetBool("show_favorites") {
		t.Fatal("the owner could not turn it off")
	}
}

func TestShowFavoritesMigrationTurnsItOn(t *testing.T) {
	e := newEnv(t)
	e.app.DB().NewQuery(`UPDATE users SET show_favorites = FALSE`).Execute()
	for _, m := range core.AppMigrations.Items() {
		if m.File == "9i_profile_favorites.go" {
			if err := m.Up(e.app); err != nil {
				t.Fatal(err)
			}
		}
	}
	for key, u := range e.users {
		if !e.reload(u).GetBool("show_favorites") {
			t.Errorf("%s: show_favorites still off", key)
		}
	}
}

func (e *env) setLikes(target string, n int) {
	e.t.Helper()
	if _, err := e.app.DB().NewQuery(`INSERT INTO stats (target, likes) VALUES ({:t}, {:n})`).
		Bind(map[string]any{"t": target, "n": n}).Execute(); err != nil {
		e.t.Fatal(err)
	}
}

func (e *env) mediaOf(parent, id string) *core.Record {
	e.t.Helper()
	col, _ := e.app.FindCollectionByNameOrId("media")
	m := core.NewRecord(col)
	f, _ := filesystem.NewFileFromBytes(photoJPEG(), "foto.jpg")
	m.Load(map[string]any{parent: id, "file": f, "alt": "foto"})
	if err := e.app.Save(m); err != nil {
		e.t.Fatal(err)
	}
	return m
}

func TestProfile(t *testing.T) {
	e := newEnv(t)
	e.must(e.do("", "GET", "/api/sobremesa/profiles/noexiste", nil), 404)

	pub := e.recipe("author", map[string]any{"title": "Cabrito"})
	recipeMedia := e.mediaOf("recipe", pub.Id) // photos go in while it is a draft
	pub.Set("status", "published")
	if err := e.app.Save(pub); err != nil {
		t.Fatal(err)
	}
	draft := e.recipe("author", map[string]any{"title": "Borrador"})
	draftMedia := e.mediaOf("recipe", draft.Id)
	e.recipe("author", map[string]any{"title": "Archivada", "status": "archived"})
	e.app.DB().NewQuery(`UPDATE recipes SET gallery = '["foto.jpg"]' WHERE id = {:id}`).Bind(map[string]any{"id": pub.Id}).Execute()
	note := e.memory("author", pub, "Recuerdo", "photo_set", "2026-01-01 10:00:00.000Z", nil)
	noteMedia := e.mediaOf("note", note.Id)
	draftNote := e.note("author", map[string]any{"title": "Borrador", "kind": "memory", "recipe": pub.Id})
	hiddenNote := e.memory("author", draft, "En receta oculta", "memory", "2026-01-01 10:00:00.000Z", nil)
	hiddenMedia := e.mediaOf("note", hiddenNote.Id)
	other := e.recipe("author2", map[string]any{"title": "Ajena", "status": "published"})

	// counted: 1 + 2 + 4 + 8 + 16
	e.setLikes("recipes/"+pub.Id, 1)
	e.setLikes("recipes/"+pub.Id+"/foto.jpg", 2)
	e.setLikes("notes/"+note.Id, 4)
	e.setLikes("media/"+noteMedia.Id, 8)
	e.setLikes("media/"+recipeMedia.Id, 16)
	// not counted: unpublished, no longer in the gallery, or someone else's
	e.setLikes("recipes/"+pub.Id+"/quitada.jpg", 100)
	e.setLikes("recipes/"+draft.Id, 200)
	e.setLikes("media/"+draftMedia.Id, 400)
	e.setLikes("notes/"+draftNote.Id, 800)
	e.setLikes("notes/"+hiddenNote.Id, 1600)
	e.setLikes("media/"+hiddenMedia.Id, 3200)
	e.setLikes("recipes/"+other.Id, 6400)

	e.must(e.do("admin", "PATCH", usersURL+"/"+e.users["author"].Id, map[string]any{"bio": "Cocinera de Linares"}), 200)
	for _, as := range []string{"", "author", "admin"} {
		r := e.must(e.do(as, "GET", "/api/sobremesa/profiles/"+e.users["author"].Id, nil), 200)
		want := map[string]any{"id": e.users["author"].Id, "name": "author", "avatar": "", "bio": "Cocinera de Linares",
			"recipes": 1.0, "likes": 31.0, "show_favorites": true}
		if len(r.Body) != len(want) {
			t.Fatalf("%q: unexpected keys: %s", as, r.Raw)
		}
		for k, v := range want {
			if r.Body[k] != v {
				t.Errorf("%q: %s = %v, want %v", as, k, r.Body[k], v)
			}
		}
		if strings.Contains(r.Raw, "@test.mx") {
			t.Fatalf("%q: email leaked: %s", as, r.Raw)
		}
	}

	// nothing published: still a profile, with zeros
	r := e.must(e.do("", "GET", "/api/sobremesa/profiles/"+e.users["reader"].Id, nil), 200)
	if r.Body["recipes"] != 0.0 || r.Body["likes"] != 0.0 {
		t.Fatal(r.Raw)
	}
}

func (e *env) heart(user, target, day string) {
	e.t.Helper()
	if _, err := e.app.DB().NewQuery(`INSERT INTO likes (target, liker, day) VALUES ({:t}, {:w}, {:d})`).
		Bind(map[string]any{"t": target, "w": "u:" + e.users[user].Id, "d": day}).Execute(); err != nil {
		e.t.Fatal(err)
	}
}

func TestProfileFavorites(t *testing.T) {
	e := newEnv(t)
	url := "/api/sobremesa/profiles/" + e.users["reader"].Id + "/favorites"
	e.must(e.do("", "GET", "/api/sobremesa/profiles/noexiste/favorites", nil), 404)

	vieja := e.recipe("author", map[string]any{"title": "Vieja", "status": "published"})
	nueva := e.recipe("author2", map[string]any{"title": "Nueva", "status": "published", "terms": []string{e.termID("season", "navidad_mx")}})
	mismoDia := e.recipe("author", map[string]any{"title": "Mismo día", "status": "published"})
	oculta := e.recipe("author", map[string]any{"title": "Oculta", "status": "draft"})
	sinCorazon := e.recipe("author", map[string]any{"title": "Sin corazón", "status": "published"})
	e.heart("reader", "recipes/"+vieja.Id, "2026-01-01")
	e.heart("reader", "recipes/"+nueva.Id, "2026-02-01")
	e.heart("reader", "recipes/"+mismoDia.Id, "2026-02-01") // same day, given later: first
	e.heart("reader", "recipes/"+oculta.Id, "2026-03-01")
	e.heart("reader", "recipes/"+sinCorazon.Id+"/foto.jpg", "2026-03-01") // a gallery photo is not the recipe
	e.heart("author", "recipes/"+sinCorazon.Id, "2026-03-01")             // someone else's heart

	r := e.must(e.do("", "GET", url, nil), 200)
	if got := r.titles(); !slices.Equal(got, []string{"Mismo día", "Nueva", "Vieja"}) {
		t.Fatalf("favorites = %v", got)
	}
	if r.Body["page"] != 1.0 || r.Body["totalPages"] != 1.0 || r.Body["totalItems"] != 3.0 || r.Body["private"] != nil {
		t.Fatalf("page: %s", r.Raw)
	}
	exp, _ := r.items()[1]["expand"].(map[string]any)
	author, _ := exp["author"].(map[string]any)
	if author["name"] != "author2" || author["role"] != nil {
		t.Fatalf("expand author: %v", exp)
	}
	if terms, _ := exp["terms"].([]any); len(terms) != 1 {
		t.Fatalf("expand terms: %v", exp)
	}
	// each term carries its taxonomy, so the web can drop values of hidden taxonomies
	if hidden := termsHidden(t, r.items()[1]); !slices.Equal(hidden, []any{false}) {
		t.Fatalf("expand terms.taxonomy.hidden: %v", hidden)
	}

	// 24 per page
	for i := range 25 {
		x := e.recipe("author", map[string]any{"title": fmt.Sprintf("R%02d", i), "status": "published"})
		e.heart("reader", "recipes/"+x.Id, "2025-01-01")
	}
	p1 := e.must(e.do("", "GET", url, nil), 200)
	p2 := e.must(e.do("", "GET", url+"?page=2", nil), 200)
	if len(p1.items()) != 24 || len(p2.items()) != 4 || p2.Body["totalPages"] != 2.0 || p2.Body["totalItems"] != 28.0 {
		t.Fatalf("pages: %d + %d, %s", len(p1.items()), len(p2.items()), p2.Raw)
	}
	if got := e.must(e.do("", "GET", url+"?page=9", nil), 200).items(); len(got) != 0 {
		t.Fatalf("page out of range: %v", got)
	}

	// hidden from everyone but the owner
	e.must(e.do("reader", "PATCH", usersURL+"/"+e.users["reader"].Id, map[string]any{"show_favorites": false}), 200)
	for _, as := range []string{"", "author", "admin"} {
		r := e.must(e.do(as, "GET", url, nil), 200)
		if r.Body["private"] != true || len(r.items()) != 0 || r.Body["totalItems"] != 0.0 || r.Body["totalPages"] != 0.0 {
			t.Fatalf("%q: %s", as, r.Raw)
		}
	}
	if r := e.must(e.do("reader", "GET", url, nil), 200); r.Body["private"] != nil || r.Body["totalItems"] != 28.0 {
		t.Fatalf("owner: %s", r.Raw)
	}
}

func TestMemoriesByAuthorAndPage(t *testing.T) {
	e := newEnv(t)
	r := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	hidden := e.recipe("author", map[string]any{"title": "Oculta", "status": "draft"})
	for i := range 5 {
		e.memory("author2", r, fmt.Sprintf("A%d", i), "memory", fmt.Sprintf("2026-01-0%d 10:00:00.000Z", i+1), nil)
	}
	e.memory("reader", r, "Ajena", "memory", "2026-02-01 10:00:00.000Z", nil)
	e.memory("author2", hidden, "En receta oculta", "memory", "2026-03-01 10:00:00.000Z", nil)
	e.note("author2", map[string]any{"title": "Borrador", "kind": "memory", "recipe": r.Id})

	by := memoriesURL + "?author=" + e.users["author2"].Id
	all := e.must(e.do("", "GET", by, nil), 200)
	if got := all.titles(); !slices.Equal(got, []string{"A4", "A3", "A2", "A1", "A0"}) {
		t.Fatalf("by author = %v", got)
	}
	if all.Body["page"] != nil || all.Body["totalItems"] != nil {
		t.Fatalf("totals without page: %s", all.Raw)
	}
	for _, it := range all.items() {
		if it["author"] != e.users["author2"].Id {
			t.Fatalf("author = %v", it["author"])
		}
	}

	p2 := e.must(e.do("", "GET", by+"&page=2&limit=2", nil), 200)
	if got := p2.titles(); !slices.Equal(got, []string{"A2", "A1"}) {
		t.Fatalf("page 2 = %v", got)
	}
	if p2.Body["page"] != 2.0 || p2.Body["totalPages"] != 3.0 || p2.Body["totalItems"] != 5.0 {
		t.Fatalf("page 2 totals: %s", p2.Raw)
	}
	p3 := e.must(e.do("", "GET", by+"&page=3&limit=2", nil), 200)
	if got := p3.titles(); !slices.Equal(got, []string{"A0"}) || p3.Body["next"] != nil {
		t.Fatalf("page 3 = %v, %s", got, p3.Raw)
	}
	if got := e.must(e.do("", "GET", memoriesURL+"?page=1&limit=50", nil), 200); got.Body["totalItems"] != 6.0 {
		t.Fatalf("all, by page: %s", got.Raw)
	}
	e.must(e.do("", "GET", by+"&page=1&before="+memoryCursor("2026-01-03 10:00:00.000Z", "x"), nil), 400)
	if got := e.must(e.do("", "GET", memoriesURL+"?author=noexiste", nil), 200).items(); len(got) != 0 {
		t.Fatalf("unknown author: %v", got)
	}
}
