package main

import (
	"bytes"
	"image"
	"image/jpeg"
	"slices"
	"strings"
	"testing"

	"github.com/pocketbase/pocketbase/core"
)

// The author platform (PRD-07): drafts saved field by field, submission checks, only drafts are edited,
// review_note for editors, and the title-state[-municipality] slug fixed at the first submission.

const recipesURL = "/api/collections/recipes/records"

var story = strings.Repeat("Mi abuela la hacía cada domingo. ", 4) // 132 characters

func photoJPEG() []byte {
	var b bytes.Buffer
	jpeg.Encode(&b, image.NewRGBA(image.Rect(0, 0, 8, 8)), nil)
	return b.Bytes()
}

// regionTerm finds or creates a region term (a state, or a municipality when parent is set).
func (e *env) regionTerm(key, es, parent string) string {
	e.t.Helper()
	tax, _ := e.app.FindFirstRecordByData("taxonomies", "key", "region")
	if t, err := e.app.FindFirstRecordByFilter("terms", "taxonomy = {:t} && key = {:k}", map[string]any{"t": tax.Id, "k": key}); err == nil {
		return t.Id
	}
	col, _ := e.app.FindCollectionByNameOrId("terms")
	t := core.NewRecord(col)
	t.Load(map[string]any{"taxonomy": tax.Id, "key": key, "name": map[string]string{"es": es, "en": es}, "parent": parent, "active": true})
	if err := e.app.Save(t); err != nil {
		e.t.Fatal(err)
	}
	return t.Id
}

func (e *env) state() string { return e.regionTerm("estadoprueba", "Nuevo León", "") }

func (e *env) town() string {
	return e.regionTerm("municipioprueba", "San Pedro Garza García", e.state())
}

// complete: everything a recipe needs for review except the cover (apiDraft uploads it).
func (e *env) complete() map[string]any {
	return map[string]any{"servings": 4, "terms": []string{e.state()}, "ingredients_text": "1 cabrito de leche",
		"instructions": "Asar a la leña.", "shared_by": "Mi abuela Chela", "sharer_story": story, "memory": story}
}

// apiDraft: a draft created by `as` through the API with only a title and a cover.
func (e *env) apiDraft(as, title string) string {
	e.t.Helper()
	return e.must(e.do(as, "POST", recipesURL, multipartForm(map[string]string{"title": title, "author": e.users[as].Id},
		"cover", "cabrito.jpg", "image/jpeg", photoJPEG())), 200).str("id")
}

func (e *env) byID(id string) *core.Record {
	e.t.Helper()
	r, err := e.app.FindRecordById("recipes", id)
	if err != nil {
		e.t.Fatal(err)
	}
	return r
}

// worker adds a superuser session as "worker" (the importer and the dashboard act as superusers).
func (e *env) worker() {
	e.t.Helper()
	col, _ := e.app.FindCollectionByNameOrId(core.CollectionNameSuperusers)
	su := core.NewRecord(col)
	su.SetEmail("worker@test.mx")
	su.SetPassword("secreto123")
	if err := e.app.Save(su); err != nil {
		e.t.Fatal(err)
	}
	e.tok["worker"], _ = su.NewAuthToken()
}

func errorFields(r res) []string {
	data, _ := r.Body["data"].(map[string]any)
	keys := []string{}
	for k := range data {
		keys = append(keys, k)
	}
	slices.Sort(keys)
	return keys
}

func TestPlatformDraft(t *testing.T) {
	e := newEnv(t)
	r := e.must(e.do("author", "POST", recipesURL, map[string]any{"title": "Cabrito", "author": e.users["author"].Id}), 200)
	if r.str("status") != "draft" || r.str("slug") != "" {
		t.Fatalf("a platform draft has no slug yet: %s", r.Raw)
	}
	if strings.Contains(r.Raw, "sobremesa") {
		t.Fatalf("internal marker leaked: %s", r.Raw)
	}
	url := recipesURL + "/" + r.str("id")
	for _, f := range []map[string]any{
		{"servings": 6}, {"wizard_step": 2}, {"ingredients_text": "#### Salsa\n2 cucharadas de azúcar"},
		{"shared_by": "Tía Lupe"}, {"own_recipe": true}, {"sharer_story": story}, {"memory": story},
		{"terms": []string{e.state()}},
	} {
		e.must(e.do("author", "PATCH", url, f), 200)
	}
	got := e.byID(r.str("id"))
	if got.GetInt("servings") != 6 || got.GetInt("wizard_step") != 2 || got.GetString("shared_by") != "Tía Lupe" ||
		!got.GetBool("own_recipe") || got.GetString("memory") != story || got.GetString("slug") != "" {
		t.Fatalf("draft not saved field by field: %v", got)
	}
	e.must(e.do("author", "PATCH", url, map[string]any{"wizard_step": 4}), 400)
	e.must(e.do("author", "PATCH", url, map[string]any{"shared_by": strings.Repeat("x", 81)}), 400)

	e.must(e.do("author2", "GET", url, nil), 404)
	e.must(e.do("author2", "PATCH", url, map[string]any{"title": "Mía"}), 404)
}

func TestSubmitForReview(t *testing.T) {
	e := newEnv(t)
	id := e.must(e.do("author", "POST", recipesURL, map[string]any{"title": "Cabrito", "author": e.users["author"].Id}), 200).str("id")
	url := recipesURL + "/" + id

	r := e.must(e.do("author", "PATCH", url, map[string]any{"status": "in_review"}), 400)
	want := []string{"cover", "ingredients_text", "instructions", "memory", "servings", "shared_by", "sharer_story", "terms"}
	if got := errorFields(r); !slices.Equal(got, want) {
		t.Fatalf("missing fields = %v, want %v", got, want)
	}
	e.must(e.do("editor", "PATCH", url, map[string]any{"status": "in_review"}), 400) // any role

	// a term of another taxonomy is not a region; short texts; own_recipe instead of shared_by
	body := e.complete()
	body["terms"] = []string{e.termID("occasion", "party")}
	body["shared_by"], body["own_recipe"] = "", true
	body["memory"] = strings.Repeat("a", 99)
	body["sharer_story"] = "   " + strings.Repeat("b", 98) + "   "
	body["status"] = "in_review"
	r = e.must(e.do("author", "PATCH", url, body), 400)
	if got := errorFields(r); !slices.Equal(got, []string{"cover", "memory", "sharer_story", "terms"}) {
		t.Fatalf("missing fields = %v", got)
	}
	if e.byID(id).GetString("status") != "draft" {
		t.Fatal("a rejected submission changed the status")
	}

	id = e.apiDraft("author", "Cabrito")
	url = recipesURL + "/" + id
	body = e.complete()
	body["shared_by"], body["own_recipe"] = "", true
	body["memory"] = strings.Repeat("ñ", 100)
	e.must(e.do("author", "PATCH", url, body), 200)
	r = e.must(e.do("author", "PATCH", url, map[string]any{"status": "in_review"}), 200)
	if r.str("status") != "in_review" {
		t.Fatal(r.Raw)
	}
}

func TestOnlyDraftsAreEdited(t *testing.T) {
	e := newEnv(t)
	url := recipesURL + "/" + e.apiDraft("author", "Machacado")
	e.must(e.do("author", "PATCH", url, e.complete()), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "in_review"}), 200)

	e.must(e.do("author", "PATCH", url, map[string]any{"title": "Otro"}), 403)
	e.must(e.do("author", "PATCH", url, map[string]any{"wizard_step": 1}), 403)
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "draft", "title": "Otro"}), 403)
	e.must(e.do("editor", "PATCH", url, map[string]any{"summary": "Corregido por el editor"}), 200)
	e.must(e.do("editor", "PATCH", url, map[string]any{"status": "published"}), 200)

	e.must(e.do("author", "PATCH", url, map[string]any{"memory": story + "más"}), 403)
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "archived"}), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"title": "Otro"}), 403)
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "published"}), 403) // archived → published
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "draft"}), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"title": "Otro"}), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "archived"}), 200) // draft → archived

	// published → draft unpublishes it
	pub := e.recipe("author", map[string]any{"title": "Publicada", "status": "published"})
	e.must(e.do("author", "PATCH", recipesURL+"/"+pub.Id, map[string]any{"status": "draft"}), 200)
	e.must(e.do("", "GET", recipesURL+"/"+pub.Id, nil), 404)
}

func TestReviewNoteIsForEditors(t *testing.T) {
	e := newEnv(t)
	me := e.users["author"].Id
	e.must(e.do("author", "POST", recipesURL, map[string]any{"title": "Nota", "author": me, "review_note": "Aprobada"}), 403)
	id := e.apiDraft("author", "Cabrito")
	url := recipesURL + "/" + id
	e.must(e.do("author", "PATCH", url, map[string]any{"review_note": "Aprobada"}), 403)
	e.must(e.do("author", "PATCH", url, e.complete()), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "in_review"}), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "published"}), 403)

	e.must(e.do("editor", "PATCH", url, map[string]any{"status": "draft", "review_note": "Faltan cantidades"}), 200)
	r := e.must(e.do("author", "GET", url, nil), 200)
	if r.str("status") != "draft" || r.str("review_note") != "Faltan cantidades" {
		t.Fatal(r.Raw)
	}
	e.must(e.do("author", "PATCH", url, map[string]any{"ingredients_text": "1 kg de cabrito"}), 200) // the note stays
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "in_review"}), 200)
	r = e.must(e.do("editor", "PATCH", url, map[string]any{"status": "published"}), 200)
	if r.str("review_note") != "" || r.str("published_at") == "" {
		t.Fatalf("publishing must clear review_note and set published_at: %s", r.Raw)
	}
}

func TestPlatformSlug(t *testing.T) {
	e := newEnv(t)
	submit := func(title string, terms []string) res {
		url := recipesURL + "/" + e.apiDraft("author", title)
		body := e.complete()
		body["terms"], body["status"] = terms, "in_review"
		return e.must(e.do("author", "PATCH", url, body), 200)
	}
	a := submit("Cabrito al Pastor", []string{e.state(), e.town()})
	if a.str("slug") != "cabrito-al-pastor-nuevo-leon-san-pedro-garza-garcia" {
		t.Fatalf("slug = %q", a.str("slug"))
	}
	if b := submit("Cabrito al pastor", []string{e.town()}); b.str("slug") != "cabrito-al-pastor-nuevo-leon-san-pedro-garza-garcia-2" {
		t.Fatalf("taken slug: %q", b.str("slug"))
	}
	c := submit("Glorias", []string{e.termID("occasion", "party"), e.state()})
	if c.str("slug") != "glorias-nuevo-leon" {
		t.Fatalf("state only: %q", c.str("slug"))
	}

	// fixed afterwards: back to draft, new title and region, sent and published again
	url := recipesURL + "/" + a.str("id")
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "draft"}), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"title": "Cabrito", "terms": []string{e.termID("region", "oaxaca")}}), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "in_review"}), 200)
	if r := e.must(e.do("editor", "PATCH", url, map[string]any{"status": "published"}), 200); r.str("slug") != a.str("slug") {
		t.Fatalf("slug changed to %q", r.str("slug"))
	}

	// an editor publishing a slugless draft directly also assigns it
	id := e.apiDraft("author", "Pan de elote")
	r := e.must(e.do("editor", "PATCH", recipesURL+"/"+id, map[string]any{"status": "published", "terms": []string{e.state()}}), 200)
	if r.str("slug") != "pan-de-elote-nuevo-leon" {
		t.Fatalf("published slug = %q", r.str("slug"))
	}
}

// The importer (worker, a superuser) and recipes saved by the server keep the title's slug on creation.
func TestImporterKeepsTitleSlug(t *testing.T) {
	e := newEnv(t)
	e.worker()
	r := e.must(e.do("worker", "POST", recipesURL, map[string]any{"title": "Carne asada", "author": e.users["author"].Id, "status": "draft"}), 200)
	if r.str("slug") != "carne-asada" {
		t.Fatalf("imported slug = %q", r.str("slug"))
	}
	if got := e.recipe("author", map[string]any{"title": "Carne asada"}).GetString("slug"); got != "carne-asada-2" {
		t.Fatalf("server-saved slug = %q", got)
	}
}

// The platform sends ingredient_lines built by the TS parser and matcher; saving them links the ingredients.
func TestPlatformIngredientLines(t *testing.T) {
	e := newEnv(t)
	azucar := e.ingredientID("azucar")
	url := recipesURL + "/" + e.apiDraft("author", "Glorias")
	r := e.must(e.do("author", "PATCH", url, map[string]any{
		"servings":         2,
		"ingredients_text": "#### Salsa\n2 cucharadas de azúcar\nsal al gusto",
		"ingredient_lines": []any{
			map[string]any{"group": "Salsa", "quantity": 2, "unit": "cda", "ingredient": azucar, "text": "2 cucharadas de azúcar"},
			map[string]any{"group": "Salsa", "text": "sal al gusto"},
		},
	}), 200)
	ids, _ := r.Body["ingredients"].([]any)
	if len(ids) != 1 || ids[0] != azucar {
		t.Fatalf("ingredients = %v", r.Body["ingredients"])
	}
	if n, _ := r.Body["nutrition"].(map[string]any); n == nil || n["counted"] != float64(1) {
		t.Fatalf("nutrition = %v", r.Body["nutrition"])
	}
}

// Notes: the same workflow; review needs title, kind and body; the slug comes from the title and stays.
func TestNotePlatformRules(t *testing.T) {
	e := newEnv(t)
	me := e.users["author"].Id
	rec := e.recipe("author", map[string]any{"title": "Cabrito"}).Id
	e.must(e.do("author", "POST", notesURL, map[string]any{"author": me, "recipe": rec, "title": "x", "review_note": "ok"}), 403)
	r := e.must(e.do("author", "POST", notesURL, map[string]any{"author": me, "recipe": rec, "title": "La abuela Chela"}), 200)
	url, slug := notesURL+"/"+r.str("id"), r.str("slug")
	if slug != "la-abuela-chela" {
		t.Fatalf("slug = %q", slug)
	}

	r = e.must(e.do("author", "PATCH", url, map[string]any{"status": "in_review", "title": " "}), 400)
	if got := errorFields(r); !slices.Equal(got, []string{"body", "kind", "title"}) {
		t.Fatalf("missing fields = %v", got)
	}
	e.must(e.do("author", "PATCH", url, map[string]any{"kind": "story", "body": "Había una vez…"}), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"review_note": "ok"}), 403)
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "in_review"}), 200)

	e.must(e.do("author", "PATCH", url, map[string]any{"body": "Otra"}), 403)
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "published"}), 403)
	e.must(e.do("editor", "PATCH", url, map[string]any{"status": "draft", "review_note": "Falta la fecha"}), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"title": "La tía Lupe"}), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "in_review"}), 200)
	r = e.must(e.do("editor", "PATCH", url, map[string]any{"status": "published"}), 200)
	if r.str("review_note") != "" || r.str("slug") != slug {
		t.Fatalf("published note: %s", r.Raw)
	}
	e.must(e.do("author", "PATCH", url, map[string]any{"title": "Otro"}), 403)
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "draft"}), 200) // published → draft
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "archived"}), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"body": "x"}), 403)
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "draft"}), 200)
}

// The server assigns the slug: users can't choose or change it (403); superusers (importer, dashboard) still can.
func TestAuthorCannotChooseSlug(t *testing.T) {
	e := newEnv(t)
	e.worker()
	me := e.users["author"].Id
	e.must(e.do("author", "POST", recipesURL, map[string]any{"title": "Slug QA", "author": me, "slug": "elegido-por-mi"}), 403)
	own := e.recipe("author", map[string]any{"title": "Mía"}).Id
	e.must(e.do("author", "POST", notesURL, map[string]any{"title": "Slug QA", "author": me, "recipe": own, "slug": "elegido-por-mi"}), 403)
	draft := recipesURL + "/" + e.apiDraft("author", "Cabrito")
	e.must(e.do("author", "PATCH", draft, map[string]any{"slug": "cambiado-por-autor"}), 403)

	pub := e.recipe("author", map[string]any{"title": "Publicada", "status": "published"})
	url := recipesURL + "/" + pub.Id
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "draft"}), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"slug": "cambiado-por-autor"}), 403)
	e.must(e.do("author", "PATCH", url, map[string]any{"slug": "publicada"}), 200) // same value: no change
	if got := e.byID(pub.Id).GetString("slug"); got != "publicada" {
		t.Fatalf("slug = %q", got)
	}

	r := e.must(e.do("worker", "POST", recipesURL, map[string]any{"title": "Importada", "author": me, "slug": "elegido"}), 200)
	if r.str("slug") != "elegido" {
		t.Fatalf("superuser slug = %q", r.str("slug"))
	}
}

// Users' covers: 2 MB (the field keeps 10 MB for the importer and the dashboard).
func TestCoverLimitForUsers(t *testing.T) {
	e := newEnv(t)
	e.worker()
	big := append(photoJPEG(), make([]byte, 3<<20)...)
	up := func(as string, data []byte) res {
		author := e.users[as]
		if author == nil {
			author = e.users["author"]
		}
		return e.do(as, "POST", recipesURL, multipartForm(map[string]string{"title": "Cabrito", "author": author.Id},
			"cover", "cabrito.jpg", "image/jpeg", data))
	}
	for _, as := range []string{"author", "editor"} {
		r := e.must(up(as, big), 400)
		if c, _ := r.Body["data"].(map[string]any)["cover"].(map[string]any); c == nil || c["code"] != "validation_file_size_limit" {
			t.Fatalf("%s: %s", as, r.Raw)
		}
	}
	id := e.apiDraft("author", "Cabrito")
	r := e.must(e.do("author", "PATCH", recipesURL+"/"+id, multipartForm(nil, "cover", "otra.jpg", "image/jpeg", big)), 400)
	if errorFields(r)[0] != "cover" {
		t.Fatal(r.Raw)
	}
	e.must(up("worker", big), 200)
}

// Resending a JSON field as read (e.g. nutrition) is not an edit; changing it is.
func TestResendingJSONIsNotAnEdit(t *testing.T) {
	e := newEnv(t)
	url := recipesURL + "/" + e.apiDraft("author", "Cabrito")
	e.must(e.do("author", "PATCH", url, e.complete()), 200)
	r := e.must(e.do("author", "PATCH", url, map[string]any{"status": "in_review"}), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"nutrition": r.Body["nutrition"], "tags": r.Body["tags"]}), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"tags": []string{"nuevo"}}), 403)
}
