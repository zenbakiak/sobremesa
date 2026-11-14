package main

import "testing"

// Notes: articles about one recipe (older ones may have none), with the editorial workflow,
// embeds and media items (API rules in migrations/4_notes_media_stats.go + hooks in notes.go).

const notesURL = "/api/collections/notes/records"

// Anyone signed in, readers too, pastes a note into a published recipe (or into their own draft); new notes need
// a recipe (PRD-11).
func TestWhoCanCreateNotes(t *testing.T) {
	e := newEnv(t)
	draft := e.recipe("author", map[string]any{"title": "Borrador"})
	pub := e.recipe("author", map[string]any{"title": "Publicada", "status": "published"})
	body := func(author, recipe string) map[string]any {
		return map[string]any{"title": "La abuela Chela", "author": e.users[author].Id, "recipe": recipe}
	}
	e.must(e.do("", "POST", notesURL, body("author", pub.Id)), 400)
	e.must(e.do("reader", "POST", notesURL, body("reader", "")), 400)         // no recipe
	e.must(e.do("author", "POST", notesURL, body("author", "")), 400)         // no recipe
	e.must(e.do("author", "POST", notesURL, body("author2", pub.Id)), 400)    // impersonation
	e.must(e.do("author2", "POST", notesURL, body("author2", draft.Id)), 400) // someone else's draft recipe
	e.must(e.do("reader", "POST", notesURL, body("reader", draft.Id)), 400)

	r := e.must(e.do("reader", "POST", notesURL, body("reader", pub.Id)), 200)
	if r.str("status") != "draft" || r.str("slug") != "la-abuela-chela" {
		t.Fatalf("defaults: %s", r.Raw)
	}
	e.must(e.do("author", "POST", notesURL, body("author", draft.Id)), 200) // own recipe
	r = e.must(e.do("author2", "POST", notesURL, body("author2", pub.Id)), 200)
	if r.str("slug") != "la-abuela-chela-3" {
		t.Fatalf("slug = %q", r.str("slug"))
	}
	e.must(e.do("author", "POST", notesURL, map[string]any{"title": "Atajo", "author": e.users["author"].Id, "recipe": pub.Id, "status": "published"}), 403)
	e.must(e.do("reader", "POST", notesURL, map[string]any{"title": "Atajo", "author": e.users["reader"].Id, "recipe": pub.Id, "status": "published"}), 403)
}

func TestNoteVisibilityAndWorkflow(t *testing.T) {
	e := newEnv(t)
	n := e.note("author", map[string]any{"title": "Cabrito en Navidad"})
	url := notesURL + "/" + n.Id

	for as, want := range map[string]int{"": 404, "reader": 404, "author2": 404, "author": 200, "editor": 200, "admin": 200} {
		if got := e.do(as, "GET", url, nil).Status; got != want {
			t.Errorf("%q viewing a draft: %d, want %d", as, got, want)
		}
	}
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "published"}), 403)
	e.must(e.do("author", "PATCH", url, map[string]any{"kind": "memory", "body": "Cada Navidad…"}), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "in_review"}), 200)
	e.must(e.do("author2", "PATCH", url, map[string]any{"title": "Mía"}), 404)
	e.must(e.do("author", "PATCH", url, map[string]any{"author": e.users["author2"].Id}), 404)

	r := e.must(e.do("editor", "PATCH", url, map[string]any{"status": "published", "summary": "Revisada"}), 200)
	if r.str("published_at") == "" {
		t.Fatal("published_at not set")
	}
	e.must(e.do("", "GET", url, nil), 200)
	if got := e.must(e.do("", "GET", notesURL, nil), 200).titles(); len(got) != 1 {
		t.Fatalf("anonymous list = %v", got)
	}
	e.must(e.do("author", "PATCH", url, map[string]any{"status": "archived"}), 200)
	e.must(e.do("", "GET", url, nil), 404)
	e.must(e.do("author2", "DELETE", url, nil), 404)
	e.must(e.do("author", "DELETE", url, nil), 204)
}

func TestReturnNoteWithReviewNote(t *testing.T) {
	e := newEnv(t)
	n := e.note("author", map[string]any{"title": "Poema", "status": "in_review"})
	e.must(e.do("editor", "PATCH", notesURL+"/"+n.Id, map[string]any{"status": "draft", "review_note": "Falta la fuente"}), 200)
	if got := e.reload(n); got.GetString("status") != "draft" || got.GetString("review_note") != "Falta la fuente" {
		t.Fatal(got)
	}
}

func TestNoteRecipeLink(t *testing.T) {
	e := newEnv(t)
	own := e.recipe("author", map[string]any{"title": "Mía"})
	other := e.recipe("author2", map[string]any{"title": "Ajena"})
	otherPub := e.recipe("author2", map[string]any{"title": "Ajena publicada", "status": "published"})
	n := e.note("author", map[string]any{"title": "Nota", "recipe": own.Id})
	url := notesURL + "/" + n.Id

	e.must(e.do("author", "PATCH", url, map[string]any{"recipe": other.Id}), 404) // unpublished, someone else's
	e.must(e.do("author", "PATCH", url, map[string]any{"recipe": otherPub.Id}), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"recipe": ""}), 200)
	e.must(e.do("author", "PATCH", url, map[string]any{"recipe": own.Id}), 200)

	// A recipe has many notes; deleting it keeps them, unlinked.
	e.note("author2", map[string]any{"title": "Otra", "recipe": own.Id})
	e.must(e.do("admin", "DELETE", "/api/collections/recipes/records/"+own.Id, nil), 204)
	if got := e.reload(n); got.GetString("recipe") != "" {
		t.Fatalf("recipe = %q, want unlinked", got.GetString("recipe"))
	}
}

func TestNoteEmbeds(t *testing.T) {
	e := newEnv(t)
	n := e.note("author", map[string]any{"title": "Videos"})
	url := notesURL + "/" + n.Id
	r := e.must(e.do("author", "PATCH", url, map[string]any{"embeds": []any{
		"https://youtu.be/dQw4w9WgXcQ", map[string]any{"url": "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC"},
	}}), 200)
	list, _ := r.Body["embeds"].([]any)
	if len(list) != 2 || list[0].(map[string]any)["src"] != "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" ||
		list[1].(map[string]any)["provider"] != "spotify" {
		t.Fatalf("embeds = %v", r.Body["embeds"])
	}
	r = e.must(e.do("author", "PATCH", url, map[string]any{"embeds": []string{"https://evil.example/v.mp4"}}), 400)
	if _, ok := r.Body["data"].(map[string]any)["embeds"]; !ok {
		t.Fatalf("error should name the field: %s", r.Raw)
	}
}

var pdf = []byte("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n")

func TestMediaItems(t *testing.T) {
	e := newEnv(t)
	n := e.note("author", map[string]any{"title": "Recetario de la tía"})
	up := func(as, note string) res {
		return e.do(as, "POST", "/api/collections/media/records", multipartForm(
			map[string]string{"note": note, "title": "Página 1", "description": "Letra de la tía", "tags": `["manuscrito"]`},
			"file", "pagina.pdf", "application/pdf", pdf))
	}
	e.must(up("", n.Id), 400)
	e.must(up("author2", n.Id), 400)
	m := e.must(up("author", n.Id), 200)
	if m.str("title") != "Página 1" || m.str("file") == "" {
		t.Fatal(m.Raw)
	}
	url := "/api/collections/media/records/" + m.str("id")

	e.must(e.do("", "GET", url, nil), 404) // draft note
	e.must(e.do("author2", "PATCH", url, map[string]any{"title": "x"}), 404)
	e.must(e.do("editor", "PATCH", url, map[string]any{"description": "Corregida"}), 200)
	other := e.note("author2", map[string]any{"title": "Ajena"})
	e.must(e.do("author", "PATCH", url, map[string]any{"note": other.Id}), 404) // can't move it to another note

	n.Set("status", "published")
	e.app.Save(n)
	e.must(e.do("", "GET", url, nil), 200)
	e.must(e.do("", "GET", "/api/collections/media/records?filter=note='"+n.Id+"'", nil), 200)

	e.must(e.do("author", "DELETE", notesURL+"/"+n.Id, nil), 204)
	if _, err := e.app.FindRecordById("media", m.str("id")); err == nil {
		t.Fatal("media not deleted with its note")
	}
}

// Like the note itself, its media items only change while the note is a draft (for its author;
// editors and admins as always).
func TestMediaOnlyInDraftNotes(t *testing.T) {
	e := newEnv(t)
	const mediaURL = "/api/collections/media/records"
	up := func(as, note string) res {
		return e.do(as, "POST", mediaURL, multipartForm(map[string]string{"note": note, "title": "Foto"},
			"file", "pagina.pdf", "application/pdf", pdf))
	}
	n := e.note("author", map[string]any{"title": "Mole de la abuela"})
	keep := e.must(up("author", n.Id), 200).str("id")
	gone := e.must(up("author", n.Id), 200).str("id")
	e.must(e.do("author", "PATCH", mediaURL+"/"+keep, map[string]any{"title": "Foto 1"}), 200)
	e.must(e.do("author", "DELETE", mediaURL+"/"+gone, nil), 204)

	for _, status := range []string{"in_review", "published"} {
		n.Set("status", status)
		if err := e.app.Save(n); err != nil {
			t.Fatal(err)
		}
		r := e.must(up("author", n.Id), 403)
		if msg, _ := r.Body["message"].(string); msg != draftOnlyMsg {
			t.Fatalf("%s: message = %q", status, msg)
		}
		e.must(e.do("author", "PATCH", mediaURL+"/"+keep, map[string]any{"title": "x"}), 403)
		e.must(e.do("author", "DELETE", mediaURL+"/"+keep, nil), 403)

		e.must(e.do("author2", "PATCH", mediaURL+"/"+keep, map[string]any{"title": "x"}), 404)
		e.must(e.do("author2", "DELETE", mediaURL+"/"+keep, nil), 404)
		e.must(up("author2", n.Id), 400)
		e.must(e.do("editor", "PATCH", mediaURL+"/"+keep, map[string]any{"description": status}), 200)
	}
	e.must(e.do("admin", "DELETE", mediaURL+"/"+keep, nil), 204)
}
