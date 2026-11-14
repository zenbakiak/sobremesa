package main

import (
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"testing"

	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/filesystem"
)

// Recipe albums (PRD-11): kinds of note, per-kind files and links, the body limit and bookmarks
// (migrations/9b_album_memories.go + hooks in notes.go).

const (
	mediaURL     = "/api/collections/media/records"
	bookmarksURL = "/api/collections/bookmarks/records"
)

// Files that sniff as their type (the server checks content, not the declared type), padded to n bytes.
func fileOf(kind string, n int) []byte {
	var head []byte
	switch kind {
	case "jpg":
		head = photoJPEG()
	case "mp3":
		head = append([]byte("ID3\x03\x00\x00\x00\x00\x00\x0a"), make([]byte, 10)...) // ID3v2.3 tag, 10 bytes
	case "mp4":
		head = []byte("\x00\x00\x00\x18ftypisom\x00\x00\x02\x00isomiso2")
	case "mov":
		head = []byte("\x00\x00\x00\x14ftypqt  \x00\x00\x02\x00qt  ")
	}
	if len(head) < n {
		head = append(head, make([]byte, n-len(head))...)
	}
	return head
}

const mb = 1 << 20

func (e *env) upload(as, note, name, ctype string, data []byte, fields map[string]string) res {
	e.t.Helper()
	f := map[string]string{"note": note}
	for k, v := range fields {
		f[k] = v
	}
	return e.do(as, "POST", mediaURL, multipartForm(f, "file", name, ctype, data))
}

func TestAlbumMigration(t *testing.T) {
	e := newEnv(t)
	notes, _ := e.app.FindCollectionByNameOrId("notes")
	kind := notes.Fields.GetByName("kind").(*core.SelectField)
	want := []string{"story", "memory", "poem", "quote", "photo_set", "illustration_set", "video", "audio"}
	if !slices.Equal(kind.Values, want) {
		t.Fatalf("kinds = %v", kind.Values)
	}
	for col, fields := range map[string][]string{"notes": {"attribution", "signature"}, "media": {"alt"}, "bookmarks": {"user", "target", "created"}} {
		c, err := e.app.FindCollectionByNameOrId(col)
		if err != nil {
			t.Fatal(err)
		}
		for _, f := range fields {
			if c.Fields.GetByName(f) == nil {
				t.Errorf("%s.%s missing", col, f)
			}
		}
	}

	// Down and up again over an older note: its content stays.
	var mig *core.Migration
	for _, m := range core.AppMigrations.Items() {
		if strings.HasPrefix(m.File, "9b_") {
			mig = m
		}
	}
	if mig == nil {
		t.Fatal("migration 9b_ not registered")
	}
	if err := mig.Down(e.app); err != nil {
		t.Fatal(err)
	}
	body := strings.Repeat("a", 15000)
	old := e.note("author", map[string]any{"title": "Vieja", "kind": "story", "body": body})
	if err := mig.Up(e.app); err != nil {
		t.Fatal(err)
	}
	if got := e.reload(old); got.GetString("body") != body || got.GetString("kind") != "story" || got.GetString("title") != "Vieja" {
		t.Fatalf("old note changed: %v", got)
	}
}

// What each kind needs before review; the 400 names what is missing.
func TestNoteMissingByKind(t *testing.T) {
	e := newEnv(t)
	pub := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	submit := func(n *core.Record) res {
		return e.do("reader", "PATCH", notesURL+"/"+n.Id, map[string]any{"status": "in_review"})
	}
	note := func(fields map[string]any) *core.Record {
		fields["recipe"] = pub.Id
		return e.note("reader", fields)
	}
	missing := func(n *core.Record, want ...string) {
		t.Helper()
		r := e.must(submit(n), 400)
		if got := errorFields(r); !slices.Equal(got, want) {
			t.Fatalf("%s: missing = %v, want %v (%s)", n.GetString("kind"), got, want, r.Raw)
		}
	}

	for _, k := range []string{"memory", "poem"} {
		n := note(map[string]any{"kind": k})
		missing(n, "body", "title")
		n.Load(map[string]any{"title": "La tía", "body": "Verso"})
		e.app.Save(n)
		e.must(submit(n), 200)
	}

	q := note(map[string]any{"kind": "quote", "attribution": "Mi abuela"})
	missing(q, "body")
	q.Set("body", "Barriga llena, corazón contento.")
	e.app.Save(q)
	e.must(submit(q), 200)

	for _, k := range []string{"photo_set", "illustration_set"} {
		n := note(map[string]any{"kind": k})
		missing(n, "media")
		e.must(e.upload("reader", n.Id, "a.jpg", "image/jpeg", fileOf("jpg", 0), nil), 200)
		r := e.must(submit(n), 400)
		if !strings.Contains(r.Raw, "descripción") {
			t.Fatalf("%s: alt not required: %s", k, r.Raw)
		}
		m, _ := e.app.FindFirstRecordByData("media", "note", n.Id)
		e.must(e.do("reader", "PATCH", mediaURL+"/"+m.Id, map[string]any{"alt": "Tamales en la mesa"}), 200)
		e.must(submit(n), 200)
	}

	v := note(map[string]any{"kind": "video"})
	missing(v, "media")
	e.must(e.do("reader", "PATCH", notesURL+"/"+v.Id, map[string]any{"embeds": []string{"https://vimeo.com/76979871"}}), 200)
	e.must(submit(v), 200)
	vf := note(map[string]any{"kind": "video"})
	e.must(e.upload("reader", vf.Id, "v.mp4", "video/mp4", fileOf("mp4", 0), nil), 200)
	e.must(submit(vf), 200)

	a := note(map[string]any{"kind": "audio", "title": "La abuela"})
	missing(a, "media")
	e.must(e.upload("reader", a.Id, "a.mp3", "audio/mpeg", fileOf("mp3", 0), nil), 200)
	e.must(submit(a), 200)

	// A later change of kind doesn't sneak the wrong files into review.
	changed := func(from, to, file string) {
		t.Helper()
		n := note(map[string]any{"kind": from, "title": "Cambio"})
		e.must(e.upload("reader", n.Id, file, "", fileOf(strings.TrimPrefix(filepath.Ext(file), "."), 0), map[string]string{"alt": "algo"}), 200)
		n.Set("kind", to)
		if err := e.app.Save(n); err != nil {
			t.Fatal(err)
		}
		missing(n, "media")
	}
	changed("audio", "photo_set", "a.mp3")
	changed("photo_set", "audio", "a.jpg")
	changed("audio", "video", "a.mp3")

	// File and link together can only come from outside the API (a direct save); sending it to review is still refused.
	both := note(map[string]any{"kind": "video", "embeds": []string{"https://vimeo.com/76979871"}})
	col, _ := e.app.FindCollectionByNameOrId("media")
	m := core.NewRecord(col)
	f, _ := filesystem.NewFileFromBytes(fileOf("mp4", 0), "v.mp4")
	m.Load(map[string]any{"note": both.Id, "file": f})
	if err := e.app.Save(m); err != nil {
		t.Fatal(err)
	}
	if r := e.must(submit(both), 400); !strings.Contains(r.Raw, "no ambos") {
		t.Fatalf("file and link: %s", r.Raw)
	}
}

func TestMediaLimitsByKind(t *testing.T) {
	e := newEnv(t)
	pub := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	note := func(kind string) *core.Record {
		return e.note("reader", map[string]any{"kind": kind, "recipe": pub.Id})
	}
	rejected := func(r res) {
		t.Helper()
		e.must(r, 400)
		if !slices.Equal(errorFields(r), []string{"file"}) || r.str("message") == "Failed to create record." {
			t.Fatalf("the 400 should name the file and say why: %s", r.Raw)
		}
	}

	photos := note("photo_set")
	for i := range 5 {
		e.must(e.upload("reader", photos.Id, "f.jpg", "image/jpeg", fileOf("jpg", 0), map[string]string{"alt": "foto", "sort": strconv.Itoa(i)}), 200)
	}
	rejected(e.upload("reader", photos.Id, "f.jpg", "image/jpeg", fileOf("jpg", 0), nil)) // the sixth
	ill := note("illustration_set")
	rejected(e.upload("reader", ill.Id, "big.jpg", "image/jpeg", fileOf("jpg", 3*mb+mb/10), nil))
	rejected(e.upload("reader", ill.Id, "song.mp3", "audio/mpeg", fileOf("mp3", 0), nil))
	rejected(e.upload("reader", ill.Id, "fake.jpg", "image/jpeg", fileOf("mp3", 0), nil)) // the content counts, not the name
	e.must(e.upload("reader", ill.Id, "ok.jpg", "image/jpeg", fileOf("jpg", 3*mb), nil), 200)

	video := note("video")
	rejected(e.upload("reader", video.Id, "big.mp4", "video/mp4", fileOf("mp4", 31*mb), nil))
	rejected(e.upload("reader", video.Id, "clip.mov", "video/quicktime", fileOf("mov", 0), nil))
	m := e.must(e.upload("reader", video.Id, "clip.mp4", "video/mp4", fileOf("mp4", 30*mb), nil), 200)
	rejected(e.upload("reader", video.Id, "dos.mp4", "video/mp4", fileOf("mp4", 0), nil))
	// file and link at once, in either order
	e.must(e.do("reader", "PATCH", notesURL+"/"+video.Id, map[string]any{"embeds": []string{"https://vimeo.com/76979871"}}), 400)
	e.must(e.do("reader", "DELETE", mediaURL+"/"+m.str("id"), nil), 204)
	e.must(e.do("reader", "PATCH", notesURL+"/"+video.Id, map[string]any{"embeds": []string{"https://www.instagram.com/p/C1a2B3c4D5e/"}}), 400)
	e.must(e.do("reader", "PATCH", notesURL+"/"+video.Id, map[string]any{"embeds": []string{"https://youtu.be/dQw4w9WgXcQ", "https://vimeo.com/76979871"}}), 400)
	e.must(e.do("reader", "PATCH", notesURL+"/"+video.Id, map[string]any{"embeds": []string{"https://vimeo.com/76979871"}}), 200)
	rejected(e.upload("reader", video.Id, "clip.mp4", "video/mp4", fileOf("mp4", 0), nil))

	audio := note("audio")
	rejected(e.upload("reader", audio.Id, "big.mp3", "audio/mpeg", fileOf("mp3", 11*mb), nil))
	e.must(e.upload("reader", audio.Id, "a.mp3", "audio/mpeg", fileOf("mp3", 10*mb), nil), 200)
	rejected(e.upload("reader", audio.Id, "b.mp3", "audio/mpeg", fileOf("mp3", 0), nil)) // a second one
	recorded := note("audio")
	e.must(e.upload("reader", recorded.Id, "grabacion.mp4", "audio/mp4", fileOf("mp4", 0), nil), 200) // Safari's recorder

	for _, k := range []string{"memory", "poem", "quote"} {
		r := e.upload("reader", note(k).Id, "f.jpg", "image/jpeg", fileOf("jpg", 0), nil)
		rejected(r)
		if r.str("message") != "Este tipo de recuerdo no lleva archivos." {
			t.Fatalf("%s: %s", k, r.Raw)
		}
	}
	// Replacing a file follows the same limits.
	p, _ := e.app.FindFirstRecordByData("media", "note", photos.Id)
	rejected(e.do("reader", "PATCH", mediaURL+"/"+p.Id, multipartForm(nil, "file", "song.mp3", "audio/mpeg", fileOf("mp3", 0))))
	// Older stories keep the field's own limits.
	e.must(e.upload("author", e.note("author", map[string]any{"kind": "story"}).Id, "p.pdf", "application/pdf", pdf, nil), 200)
	// Other kinds keep any embed.
	e.must(e.do("reader", "PATCH", notesURL+"/"+note("memory").Id, map[string]any{"embeds": []string{"https://www.instagram.com/p/C1a2B3c4D5e/"}}), 200)
}

func TestNoteBodyLimit(t *testing.T) {
	e := newEnv(t)
	pub := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	me := e.users["reader"].Id
	r := e.do("reader", "POST", notesURL, map[string]any{"author": me, "recipe": pub.Id, "kind": "memory", "body": strings.Repeat("ñ", 10001)})
	e.must(r, 400)
	if got := errorFields(r); !slices.Equal(got, []string{"body"}) {
		t.Fatalf("fields = %v", got)
	}
	n := e.must(e.do("reader", "POST", notesURL, map[string]any{"author": me, "recipe": pub.Id, "kind": "memory", "body": strings.Repeat("ñ", 10000)}), 200)
	e.must(e.do("reader", "PATCH", notesURL+"/"+n.str("id"), map[string]any{"body": strings.Repeat("ñ", 10001)}), 400)

	old := e.note("reader", map[string]any{"title": "Vieja", "kind": "story", "body": strings.Repeat("a", 15000)})
	url := notesURL + "/" + old.Id
	e.must(e.do("reader", "PATCH", url, map[string]any{"title": "Vieja, corregida", "body": strings.Repeat("a", 15000)}), 200)
	e.must(e.do("reader", "PATCH", url, map[string]any{"body": strings.Repeat("a", 14999)}), 400)
}

func TestBookmarks(t *testing.T) {
	e := newEnv(t)
	pub := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	ownDraft := e.recipe("author", map[string]any{"title": "Borrador"})
	note := e.note("author2", map[string]any{"title": "Publicada", "status": "published", "recipe": pub.Id})
	draftNote := e.note("author2", map[string]any{"title": "Borrador", "recipe": pub.Id})
	save := func(as, user, target string) res {
		return e.do(as, "POST", bookmarksURL, map[string]any{"user": e.users[user].Id, "target": target})
	}

	b := e.must(save("reader", "reader", "notes/"+note.Id), 200)
	e.must(save("reader", "reader", "recipes/"+pub.Id), 200)
	r := e.must(save("reader", "reader", "notes/"+note.Id), 400) // the same target twice
	if r.Body["data"] == nil {
		t.Fatalf("duplicate: %s", r.Raw)
	}
	e.must(save("reader", "reader", "notes/"+draftNote.Id), 400) // someone else's draft
	e.must(save("reader", "reader", "notes/nada"), 400)
	e.must(save("reader", "reader", "cosas/"+pub.Id), 400)
	e.must(save("author", "author", "recipes/"+ownDraft.Id), 200) // their own draft
	e.must(save("author2", "author2", "notes/"+draftNote.Id), 200)
	e.must(save("author", "reader", "recipes/"+pub.Id), 400) // for someone else
	e.must(save("", "reader", "recipes/"+pub.Id), 400)

	if got := e.must(e.do("reader", "GET", bookmarksURL, nil), 200).items(); len(got) != 2 {
		t.Fatalf("own list = %v", got)
	}
	if got := e.must(e.do("author", "GET", bookmarksURL, nil), 200).items(); len(got) != 1 {
		t.Fatalf("author sees %v", got)
	}
	url := bookmarksURL + "/" + b.str("id")
	e.must(e.do("author", "GET", url, nil), 404)
	e.must(e.do("author", "DELETE", url, nil), 404)
	e.must(e.do("reader", "PATCH", url, map[string]any{"target": "recipes/" + pub.Id}), 403)
	e.must(e.do("reader", "DELETE", url, nil), 204)
}
