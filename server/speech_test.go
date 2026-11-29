package main

import (
	"reflect"
	"testing"

	"github.com/pocketbase/pocketbase/core"
)

// Pre-generated voice (PRD-09): speech_pending (speech.go) and the speech_audio collection
// (migrations/8_speech_audio.go).

const speechURL = "/api/collections/speech_audio/records"

// mp3: an ID3 header, enough for PocketBase to detect audio/mpeg.
var mp3 = append([]byte("ID3\x04\x00\x00\x00\x00\x00\x40"), make([]byte, 64)...)

func (e *env) pending(r *core.Record) bool {
	e.t.Helper()
	return e.reload(r).GetBool("speech_pending")
}

func TestSpeechPending(t *testing.T) {
	for _, c := range []struct {
		collection string
		create     func(e *env) *core.Record
		spoken     map[string]any
	}{
		{"recipes", func(e *env) *core.Record { return e.recipe("author", map[string]any{"title": "Cabrito"}) },
			map[string]any{"instructions": "Asar a la leña toda la noche."}},
		{"notes", func(e *env) *core.Record {
			return e.note("author", map[string]any{"title": "La tía", "kind": "memory"})
		},
			map[string]any{"body": "Cada Navidad hacía tamales."}},
	} {
		t.Run(c.collection, func(t *testing.T) {
			e := newEnv(t)
			e.worker()
			r := c.create(e)
			url := "/api/collections/" + c.collection + "/records/" + r.Id
			clear := func() {
				t.Helper()
				e.must(e.do("worker", "PATCH", url, map[string]any{"speech_pending": false}), 200)
				if e.pending(r) {
					t.Fatal("the worker's clear was undone by the hook")
				}
			}

			e.must(e.do("author", "PATCH", url, c.spoken), 200)
			if e.pending(r) {
				t.Fatal("a draft is marked")
			}
			e.must(e.do("editor", "PATCH", url, map[string]any{"status": "published"}), 200)
			if !e.pending(r) {
				t.Fatal("publishing doesn't mark")
			}
			clear()

			e.must(e.do("editor", "PATCH", url, multipartForm(nil, "cover", "cabrito.jpg", "image/jpeg", photoJPEG())), 200)
			e.must(e.do("editor", "PATCH", url, map[string]any{"summary": "Otra"}), 200)
			if e.pending(r) {
				t.Fatal("changing the cover or the summary marks")
			}
			e.must(e.do("editor", "PATCH", url, map[string]any{"title": "Otro título"}), 200)
			if !e.pending(r) {
				t.Fatal("changing the title of a published record doesn't mark")
			}
			clear()
			e.must(e.do("editor", "PATCH", url, c.spoken), 200) // same text: no change
			if e.pending(r) {
				t.Fatal("resending the same text marks")
			}
			changed := map[string]any{}
			for k, v := range c.spoken {
				changed[k] = v.(string) + " Más."
			}
			e.must(e.do("editor", "PATCH", url, changed), 200)
			if !e.pending(r) {
				t.Fatal("changing what is read doesn't mark")
			}

			// Nobody but the worker writes the flag.
			for _, as := range []string{"editor", "admin"} {
				e.must(e.do(as, "PATCH", url, map[string]any{"speech_pending": false}), 403)
			}
			clear()
			e.must(e.do("editor", "PATCH", url, map[string]any{"speech_pending": true}), 403)
			body := map[string]any{"title": "Nueva", "author": e.users["author"].Id, "speech_pending": true}
			if c.collection == "notes" {
				body["recipe"] = e.recipe("author", map[string]any{"title": "Mía"}).Id // notes need a recipe (PRD-11)
			}
			e.must(e.do("author", "POST", "/api/collections/"+c.collection+"/records", body), 403)
		})
	}
}

func TestRecipeFieldsThatMarkSpeech(t *testing.T) {
	e := newEnv(t)
	e.worker()
	r := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published", "servings": 4,
		"ingredient_lines": []any{line(1, "", "", "1 cabrito")}})
	url := recipesURL + "/" + r.Id
	for field, value := range map[string]any{
		"ingredients_text": "1 cabrito de leche", "ingredient_lines": []any{line(2, "", "", "2 cabritos")},
		"story": "Mi abuela la hacía.", "servings": 6, "yield": "1 charola",
	} {
		e.must(e.do("worker", "PATCH", url, map[string]any{"speech_pending": false}), 200)
		e.must(e.do("editor", "PATCH", url, map[string]any{field: value}), 200)
		if !e.pending(r) {
			t.Errorf("changing %s doesn't mark", field)
		}
	}
	e.must(e.do("worker", "PATCH", url, map[string]any{"speech_pending": false}), 200)
	e.must(e.do("editor", "PATCH", url, map[string]any{"ingredient_lines": []any{line(2, "", "", "2 cabritos")}}), 200)
	if e.pending(r) {
		t.Error("resending the same ingredient_lines marks")
	}
}

func TestSpeechAudio(t *testing.T) {
	e := newEnv(t)
	e.worker()
	draft := e.recipe("author", map[string]any{"title": "Borrador"})
	pub := e.recipe("author", map[string]any{"title": "Publicada", "status": "published"})
	draftNote := e.note("author", map[string]any{"title": "Borrador"})
	pubNote := e.note("author", map[string]any{"title": "Publicada", "status": "published"})
	upload := func(as, parent, id, section string) res {
		return e.do(as, "POST", speechURL, multipartForm(map[string]string{parent: id, "section": section,
			"hash": "abc", "voice": "es_MX-claude-high", "duration_ms": "1200", "params": `{"sentence_silence":0.35}`},
			"audio", "a.mp3", "audio/mpeg", mp3))
	}

	for _, as := range []string{"", "reader", "author", "editor", "admin"} {
		if got := upload(as, "recipe", pub.Id, "preparation").Status; got != 403 {
			t.Errorf("%q creating an audio: %d, want 403", as, got)
		}
	}
	ids := map[string]string{}
	for _, p := range []struct{ key, parent, id string }{
		{"draft", "recipe", draft.Id}, {"pub", "recipe", pub.Id}, {"draftNote", "note", draftNote.Id}, {"pubNote", "note", pubNote.Id},
	} {
		ids[p.key] = e.must(upload("worker", p.parent, p.id, "preparation"), 200).str("id")
	}
	e.must(upload("worker", "recipe", pub.Id, "preparation"), 400) // one row per section
	noParams := e.do("worker", "POST", speechURL, multipartForm(map[string]string{"recipe": pub.Id, "section": "step:1",
		"hash": "abc", "voice": "es_MX-claude-high"}, "audio", "a.mp3", "audio/mpeg", mp3))
	if data, _ := e.must(noParams, 400).Body["data"].(map[string]any); data["params"] == nil {
		t.Errorf("params not required: %s", noParams.Raw)
	}
	if got := e.must(e.do("", "GET", speechURL+"/"+ids["pub"], nil), 200).Body["params"]; !reflect.DeepEqual(got, map[string]any{"sentence_silence": 0.35}) {
		t.Errorf("params = %v, the web needs them to recompute the hash", got)
	}
	e.must(e.do("editor", "PATCH", speechURL+"/"+ids["pub"], map[string]any{"hash": "x"}), 403)
	e.must(e.do("admin", "DELETE", speechURL+"/"+ids["pub"], nil), 403)

	for _, as := range []string{"", "reader"} {
		list := e.must(e.do(as, "GET", speechURL, nil), 200).items()
		got := map[string]bool{}
		for _, it := range list {
			got[it["id"].(string)] = true
		}
		if len(list) != 2 || !got[ids["pub"]] || !got[ids["pubNote"]] {
			t.Errorf("%q lists %v, want only the published recipe's and note's audios", as, list)
		}
		e.must(e.do(as, "GET", speechURL+"/"+ids["draft"], nil), 404)
		e.must(e.do(as, "GET", speechURL+"/"+ids["draftNote"], nil), 404)
		e.must(e.do(as, "GET", speechURL+"/"+ids["pub"], nil), 200)
	}

	// Deleting the parent deletes its audios.
	for _, p := range []*core.Record{pub, pubNote} {
		if err := e.app.Delete(p); err != nil {
			t.Fatal(err)
		}
	}
	for _, k := range []string{"pub", "pubNote"} {
		if _, err := e.app.FindRecordById("speech_audio", ids[k]); err == nil {
			t.Errorf("%s audio not deleted with its parent", k)
		}
	}
}
