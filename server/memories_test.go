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

// Public reading of the recipe albums and the signed-in user's hearts (memories.go, PRD-11).

const memoriesURL = "/api/sobremesa/memories"

// memory creates a published note of `author` in `recipe` with an explicit published_at (ties on purpose).
func (e *env) memory(author string, recipe *core.Record, title, kind, publishedAt string, extra map[string]any) *core.Record {
	e.t.Helper()
	f := map[string]any{"title": title, "kind": kind, "body": "Texto de " + title, "recipe": recipe.Id,
		"status": "published", "published_at": publishedAt}
	for k, v := range extra {
		f[k] = v
	}
	return e.note(author, f)
}

func TestMemoriesListing(t *testing.T) {
	e := newEnv(t)
	cabrito := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	glorias := e.recipe("author", map[string]any{"title": "Glorias", "status": "published"})
	hidden := e.recipe("author", map[string]any{"title": "Oculta", "status": "draft"})

	e.memory("author", cabrito, "Uno", "memory", "2026-01-01 10:00:00.000Z", nil)
	e.memory("author2", cabrito, "Dos", "poem", "2026-01-03 10:00:00.000Z", nil)
	e.memory("reader", glorias, "Tres", "quote", "2026-01-02 10:00:00.000Z", nil)
	e.memory("author", hidden, "En receta oculta", "memory", "2026-01-04 10:00:00.000Z", nil)
	e.note("author", map[string]any{"title": "Borrador", "kind": "memory", "recipe": cabrito.Id})
	e.note("author", map[string]any{"title": "En revisión", "kind": "memory", "recipe": cabrito.Id, "status": "in_review"})

	all := e.must(e.do("", "GET", memoriesURL, nil), 200)
	if got := all.titles(); !slices.Equal(got, []string{"Dos", "Tres", "Uno"}) {
		t.Fatalf("all = %v", got)
	}
	if all.Body["next"] != nil || all.Body["summary"] != nil {
		t.Fatalf("next/summary without recipe: %s", all.Raw)
	}
	if got := e.must(e.do("", "GET", memoriesURL+"?recipe="+cabrito.GetString("slug"), nil), 200).titles(); !slices.Equal(got, []string{"Dos", "Uno"}) {
		t.Fatalf("recipe = %v", got)
	}
	if got := e.must(e.do("", "GET", memoriesURL+"?recipe="+cabrito.GetString("slug")+"&kind=poem", nil), 200).titles(); !slices.Equal(got, []string{"Dos"}) {
		t.Fatalf("recipe+kind = %v", got)
	}
	if got := e.must(e.do("", "GET", memoriesURL+"?kind=quote", nil), 200).titles(); !slices.Equal(got, []string{"Tres"}) {
		t.Fatalf("kind = %v", got)
	}
	e.must(e.do("", "GET", memoriesURL+"?kind=receta", nil), 400)
	e.must(e.do("", "GET", memoriesURL+"?recipe="+hidden.GetString("slug"), nil), 404)
	e.must(e.do("", "GET", memoriesURL+"?recipe=no-existe", nil), 404)
	e.must(e.do("", "GET", memoriesURL+"?before=abc", nil), 400)

	it := all.items()[0]
	rec, _ := it["recipe"].(map[string]any)
	if rec["id"] != cabrito.Id || rec["slug"] != cabrito.GetString("slug") || rec["title"] != "Cabrito" {
		t.Fatalf("recipe = %v", rec)
	}
	if it["kind"] != "poem" || it["body"] != "Texto de Dos" || it["published_at"] != "2026-01-03 10:00:00.000Z" {
		t.Fatalf("item = %v", it)
	}
}

func TestMemoriesCursor(t *testing.T) {
	e := newEnv(t)
	r := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	// 7 notes, four of them at the same instant: pages of 2 must cover them all exactly once, in order.
	for i, at := range []string{"2026-01-05", "2026-01-04", "2026-01-04", "2026-01-04", "2026-01-04", "2026-01-03", "2026-01-01"} {
		e.memory("author", r, fmt.Sprintf("N%d", i), "memory", at+" 10:00:00.000Z", nil)
	}
	// expected order: published_at DESC, id DESC
	notes, err := e.app.FindRecordsByFilter("notes", "status = 'published'", "-published_at,-id", 0, 0)
	if err != nil || len(notes) != 7 {
		t.Fatal(len(notes), err)
	}
	want := []string{}
	for _, n := range notes {
		want = append(want, n.Id)
	}

	got, cursor, pages := []string{}, "", 0
	for {
		u := memoriesURL + "?limit=2"
		if cursor != "" {
			u += "&before=" + url.QueryEscape(cursor)
		}
		page := e.must(e.do("", "GET", u, nil), 200)
		for _, it := range page.items() {
			got = append(got, it["id"].(string))
		}
		pages++
		next, _ := page.Body["next"].(string)
		if next == "" {
			break
		}
		cursor = next
		if pages > 10 {
			t.Fatal("cursor never ends")
		}
	}
	if !slices.Equal(got, want) || pages != 4 {
		t.Fatalf("paged %v in %d pages, want %v", got, pages, want)
	}
}

func TestMemoriesItem(t *testing.T) {
	e := newEnv(t)
	r := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	signed := e.memory("author", r, "Firmada", "photo_set", "2026-01-02 10:00:00.000Z", map[string]any{"signature": "La tía Chela"})
	unsigned := e.memory("author2", r, "Sin firma", "video", "2026-01-01 10:00:00.000Z",
		map[string]any{"embeds": []map[string]any{{"url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"}}})
	e.memory("author2", r, "Otra", "memory", "2025-12-01 10:00:00.000Z", nil)
	draft := e.note("author", map[string]any{"title": "Borrador", "kind": "memory", "recipe": r.Id})

	mediaCol, _ := e.app.FindCollectionByNameOrId("media")
	for i, cap := range []string{"Segunda", "Primera"} {
		m := core.NewRecord(mediaCol)
		m.Id = []string{"aaaaaaaaaaaaaa1", "zzzzzzzzzzzzzz1"}[i] // id order opposite to sort
		f, _ := filesystem.NewFileFromBytes(photoJPEG(), "foto.jpg")
		m.Load(map[string]any{"note": signed.Id, "file": f, "title": cap, "alt": "alt " + cap, "sort": 1 - i})
		if err := e.app.Save(m); err != nil {
			t.Fatal(err)
		}
	}

	page := e.must(e.do("", "GET", memoriesURL+"?recipe="+r.GetString("slug"), nil), 200)
	// only the author's id (for the profile link, PRD-17), never the record or the email
	if strings.Contains(page.Raw, "@test.mx") || strings.Contains(page.Raw, `"email"`) || strings.Contains(page.Raw, `"expand"`) {
		t.Fatalf("leaks the author: %s", page.Raw)
	}
	items := page.items()
	if items[0]["author"] != e.users["author"].Id || items[1]["author"] != e.users["author2"].Id {
		t.Fatalf("authors = %v, %v", items[0]["author"], items[1]["author"])
	}
	if items[0]["signature"] != "La tía Chela" || items[1]["signature"] != "author2" {
		t.Fatalf("signatures = %v, %v", items[0]["signature"], items[1]["signature"])
	}
	if _, ok := items[0]["liked"]; ok {
		t.Fatalf("liked for an anonymous caller without X-Visitor: %v", items[0])
	}
	media, _ := items[0]["media"].([]any)
	if len(media) != 2 {
		t.Fatalf("media = %v", media)
	}
	first := media[0].(map[string]any)
	if first["title"] != "Primera" || first["alt"] != "alt Primera" ||
		first["url"] != "/api/files/"+mediaCol.Id+"/"+first["id"].(string)+"/"+first["file"].(string) {
		t.Fatalf("media[0] = %v", first)
	}
	if m, _ := items[1]["media"].([]any); m == nil || len(m) != 0 {
		t.Fatalf("no media should be [] : %v", items[1]["media"])
	}
	if emb, _ := items[1]["embeds"].([]any); len(emb) != 1 || emb[0].(map[string]any)["provider"] != "youtube" {
		t.Fatalf("embeds = %v", items[1]["embeds"])
	}
	summary, _ := page.Body["summary"].(map[string]any)
	if summary["memories"] != float64(3) || summary["people"] != float64(2) {
		t.Fatalf("summary = %v", summary)
	}

	one := e.must(e.do("", "GET", memoriesURL+"?slug="+unsigned.GetString("slug"), nil), 200)
	if got := one.titles(); !slices.Equal(got, []string{"Sin firma"}) || one.Body["next"] != nil {
		t.Fatalf("slug = %v %s", got, one.Raw)
	}
	e.must(e.do("", "GET", memoriesURL+"?slug="+draft.GetString("slug"), nil), 404)
	e.must(e.do("author", "GET", memoriesURL+"?slug="+draft.GetString("slug"), nil), 404) // not even for its author
	e.must(e.do("", "GET", memoriesURL+"?slug=no-existe", nil), 404)
}

func TestMemoriesLikedSavedStats(t *testing.T) {
	e := newEnv(t)
	r := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	a := e.memory("author", r, "A", "memory", "2026-01-02 10:00:00.000Z", nil)
	e.memory("author", r, "B", "memory", "2026-01-01 10:00:00.000Z", nil)

	like := func(as string, hdr map[string]string, target string) {
		e.must(e.doWith(as, hdr, "POST", "/api/sobremesa/like", map[string]any{"target": target, "liked": true}), 200)
	}
	like("reader", nil, "notes/"+a.Id)
	like("", visitorHdr("ana"), "notes/"+a.Id)
	e.must(e.do("reader", "POST", bookmarksURL, map[string]any{"user": e.users["reader"].Id, "target": "notes/" + a.Id}), 200)
	e.must(e.doWith("", visitorHdr("ana"), "POST", "/api/sobremesa/track", map[string]any{"event": "view", "targets": []string{"notes/" + a.Id}}), 204)

	flags := func(r res) [][2]any {
		out := [][2]any{}
		for _, it := range r.items() {
			out = append(out, [2]any{it["liked"], it["saved"]})
		}
		return out
	}
	reader := e.must(e.do("reader", "GET", memoriesURL, nil), 200)
	if got := flags(reader); !slices.Equal(got, [][2]any{{true, true}, {false, false}}) {
		t.Fatalf("reader liked/saved = %v", got)
	}
	stats, _ := reader.items()[0]["stats"].(map[string]any)
	if stats["likes"] != float64(2) || stats["views"] != float64(1) {
		t.Fatalf("stats = %v", stats)
	}
	if got := flags(e.must(e.do("author2", "GET", memoriesURL, nil), 200)); !slices.Equal(got, [][2]any{{false, false}, {false, false}}) {
		t.Fatalf("author2 liked/saved = %v", got)
	}
	// anonymous with X-Visitor: liked, but no saved
	if got := flags(e.must(e.doWith("", visitorHdr("ana"), "GET", memoriesURL, nil), 200)); !slices.Equal(got, [][2]any{{true, nil}, {false, nil}}) {
		t.Fatalf("visitor liked/saved = %v", got)
	}
}

func TestMyLikes(t *testing.T) {
	e := newEnv(t)
	mine := "/api/sobremesa/likes/mine"
	e.must(e.do("", "GET", mine+"?type=notes", nil), 401)
	e.must(e.doWith("", visitorHdr("ana"), "GET", mine+"?type=notes", nil), 401)
	e.must(e.do("reader", "GET", mine+"?type=media", nil), 400)

	r1 := e.recipe("author", map[string]any{"title": "Uno", "status": "published"})
	r2 := e.recipe("author", map[string]any{"title": "Dos", "status": "published"})
	r3 := e.recipe("author", map[string]any{"title": "Tres", "status": "published"})
	n1 := e.memory("author", r1, "Nota", "memory", "2026-01-01 10:00:00.000Z", nil)
	n2 := e.memory("author", r2, "Nota de receta que se despublica", "memory", "2026-01-01 10:00:00.000Z", nil)
	n3 := e.memory("author", r1, "Nota que se archiva", "memory", "2026-01-01 10:00:00.000Z", nil)

	like := func(as, target string) {
		e.must(e.do(as, "POST", "/api/sobremesa/like", map[string]any{"target": target, "liked": true}), 200)
	}
	like("reader", "recipes/"+r1.Id)
	like("reader", "recipes/"+r2.Id)
	like("reader", "recipes/"+r3.Id)
	like("reader", "notes/"+n1.Id)
	like("reader", "notes/"+n2.Id)
	like("reader", "notes/"+n3.Id)
	like("author2", "recipes/"+r1.Id)
	// older hearts, from previous days
	e.app.DB().NewQuery(`UPDATE likes SET day = '2026-01-01' WHERE target = {:t}`).Bind(map[string]any{"t": "recipes/" + r3.Id}).Execute()
	// unpublishing r2 hides it and its note; r1's gallery heart is not a recipe heart
	for _, rec := range []*core.Record{r2, n3} {
		rec.Set("status", "archived")
		if err := e.app.Save(rec); err != nil {
			t.Fatal(err)
		}
	}
	e.app.DB().NewQuery(`INSERT INTO likes (id, target, liker, day) VALUES ('galleryheart001', {:t}, {:w}, '2099-01-01')`).
		Bind(map[string]any{"t": "recipes/" + r1.Id + "/foto.jpg", "w": "u:" + e.users["reader"].Id}).Execute()

	ids := func(r res) []string {
		out := []string{}
		for _, it := range r.items() {
			if it["target"] != it["id"] && !strings.HasSuffix(it["target"].(string), "/"+it["id"].(string)) {
				t.Fatalf("target/id mismatch: %v", it)
			}
			out = append(out, it["id"].(string))
		}
		return out
	}
	rec := e.must(e.do("reader", "GET", mine+"?type=recipes", nil), 200)
	if got := ids(rec); !slices.Equal(got, []string{r1.Id, r3.Id}) {
		t.Fatalf("recipes = %v, want [%s %s]", got, r1.Id, r3.Id)
	}
	if rec.Body["page"] != float64(1) || rec.Body["totalPages"] != float64(1) {
		t.Fatalf("paging = %s", rec.Raw)
	}
	if got := ids(e.must(e.do("reader", "GET", mine+"?type=notes", nil), 200)); !slices.Equal(got, []string{n1.Id}) {
		t.Fatalf("notes = %v", got)
	}
	if got := ids(e.must(e.do("author2", "GET", mine+"?type=recipes", nil), 200)); !slices.Equal(got, []string{r1.Id}) {
		t.Fatalf("author2 recipes = %v", got)
	}
	empty := e.must(e.do("editor", "GET", mine+"?type=notes", nil), 200)
	if len(empty.items()) != 0 || empty.Body["totalPages"] != float64(0) {
		t.Fatalf("editor = %s", empty.Raw)
	}
}

// Hearts on the same day come back latest first, 25 per page.
func TestMyLikesPages(t *testing.T) {
	e := newEnv(t)
	want := []string{}
	for i := range 27 {
		r := e.recipe("author", map[string]any{"title": fmt.Sprintf("R%02d", i), "status": "published"})
		e.must(e.do("reader", "POST", "/api/sobremesa/like", map[string]any{"target": "recipes/" + r.Id, "liked": true}), 200)
		want = slices.Insert(want, 0, r.Id)
	}
	got := []string{}
	for p := 1; p <= 2; p++ {
		r := e.must(e.do("reader", "GET", fmt.Sprintf("/api/sobremesa/likes/mine?type=recipes&page=%d", p), nil), 200)
		if r.Body["totalPages"] != float64(2) || r.Body["page"] != float64(p) {
			t.Fatalf("page %d: %s", p, r.Raw)
		}
		for _, it := range r.items() {
			got = append(got, it["id"].(string))
		}
	}
	if !slices.Equal(got, want) {
		t.Fatalf("order = %v, want %v", got, want)
	}
}
