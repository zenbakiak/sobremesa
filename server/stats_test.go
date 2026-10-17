package main

import (
	"testing"

	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/filesystem"
)

// Impressions, views and hearts (stats.go).

func visitorHdr(id string) map[string]string {
	return map[string]string{"X-Visitor": id + "-0123456789abcdef", "User-Agent": "Mozilla/5.0"}
}

func (e *env) counts(target string) map[string]any {
	e.t.Helper()
	r := e.must(e.do("", "GET", "/api/sobremesa/stats?targets="+target, nil), 200)
	return r.Body[target].(map[string]any)
}

func TestTrackCountsOncePerVisitorPerDay(t *testing.T) {
	e := newEnv(t)
	pub := e.recipe("author", map[string]any{"title": "Glorias", "status": "published"})
	draft := e.recipe("author", map[string]any{"title": "Borrador"})
	target := "recipes/" + pub.Id
	track := func(hdr map[string]string, event string, targets ...string) {
		e.must(e.doWith("", hdr, "POST", "/api/sobremesa/track", map[string]any{"event": event, "targets": targets}), 204)
	}

	track(visitorHdr("ana"), "view", target)
	track(visitorHdr("ana"), "view", target)      // same visitor, same day
	track(visitorHdr("beto"), "view", target)     // another visitor
	e.must(e.doWith("author2", nil, "POST", "/api/sobremesa/track", map[string]any{"event": "view", "targets": []string{target}}), 204)
	track(map[string]string{"User-Agent": "Googlebot/2.1"}, "view", target) // bots don't count
	track(visitorHdr("ana"), "view", "recipes/"+draft.Id)                  // unpublished: ignored
	track(visitorHdr("ana"), "impression", target, target, "recipes/nope") // duplicates and unknown ignored

	got := e.counts(target)
	if got["views"] != 3.0 || got["impressions"] != 1.0 || got["likes"] != 0.0 {
		t.Fatalf("counts = %v", got)
	}
	if got := e.counts("recipes/" + draft.Id); got["views"] != 0.0 {
		t.Fatalf("draft counted: %v", got)
	}
	e.must(e.do("", "POST", "/api/sobremesa/track", map[string]any{"event": "click", "targets": []string{target}}), 400)
}

func TestTrackGalleryPhotosAndMedia(t *testing.T) {
	e := newEnv(t)
	pub := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	// target checks only read the gallery's file names
	e.app.DB().NewQuery("UPDATE recipes SET gallery = '[\"foto.pdf\"]' WHERE id = {:id}").Bind(map[string]any{"id": pub.Id}).Execute()

	n := e.note("author", map[string]any{"title": "Nota", "status": "published"})
	col, _ := e.app.FindCollectionByNameOrId("media")
	m := core.NewRecord(col)
	f, _ := filesystem.NewFileFromBytes(pdf, "doc.pdf")
	m.Load(map[string]any{"note": n.Id, "file": f})
	if err := e.app.Save(m); err != nil {
		t.Fatal(err)
	}

	targets := []string{"recipes/" + pub.Id + "/foto.pdf", "recipes/" + pub.Id + "/otra.jpg", "notes/" + n.Id, "media/" + m.Id}
	e.must(e.doWith("", visitorHdr("ana"), "POST", "/api/sobremesa/track", map[string]any{"event": "view", "targets": targets}), 204)
	for i, want := range []float64{1, 0, 1, 1} {
		if got := e.counts(targets[i])["views"]; got != want {
			t.Errorf("%s views = %v, want %v", targets[i], got, want)
		}
	}
}

func TestLikes(t *testing.T) {
	e := newEnv(t)
	n := e.note("author", map[string]any{"title": "Nota", "status": "published"})
	draft := e.note("author", map[string]any{"title": "Borrador"})
	target := "notes/" + n.Id
	like := func(as string, hdr map[string]string, liked bool) res {
		return e.doWith(as, hdr, "POST", "/api/sobremesa/like", map[string]any{"target": target, "liked": liked})
	}

	if r := e.must(like("", visitorHdr("ana"), true), 200); r.Body["likes"] != 1.0 || r.Body["liked"] != true {
		t.Fatal(r.Raw)
	}
	e.must(like("", visitorHdr("ana"), true), 200) // idempotent
	e.must(like("reader", nil, true), 200)         // any signed-in user
	if r := e.must(like("", visitorHdr("beto"), true), 200); r.Body["likes"] != 3.0 {
		t.Fatal(r.Raw)
	}
	if r := e.must(like("", visitorHdr("beto"), false), 200); r.Body["likes"] != 2.0 {
		t.Fatal(r.Raw)
	}
	e.must(like("", visitorHdr("beto"), false), 200) // unliking twice doesn't go below
	e.must(like("", nil, true), 400)                 // neither session nor visitor id
	e.must(e.doWith("", visitorHdr("ana"), "POST", "/api/sobremesa/like", map[string]any{"target": "notes/" + draft.Id, "liked": true}), 404)

	// `liked` is per caller
	r := e.must(e.doWith("", visitorHdr("ana"), "GET", "/api/sobremesa/stats?targets="+target, nil), 200)
	if got := r.Body[target].(map[string]any); got["likes"] != 2.0 || got["liked"] != true {
		t.Fatalf("ana: %v", got)
	}
	if got := e.counts(target); got["liked"] != false {
		t.Fatalf("anonymous without id: %v", got)
	}
}

func TestDailyStatsArePrivate(t *testing.T) {
	e := newEnv(t)
	n := e.note("author", map[string]any{"title": "Nota", "status": "published"})
	target := "notes/" + n.Id
	e.must(e.doWith("", visitorHdr("ana"), "POST", "/api/sobremesa/track", map[string]any{"event": "view", "targets": []string{target}}), 204)
	e.must(e.doWith("", visitorHdr("ana"), "POST", "/api/sobremesa/like", map[string]any{"target": target, "liked": true}), 200)

	url := "/api/sobremesa/stats/daily?targets=" + target
	e.must(e.do("", "GET", url, nil), 401)
	e.must(e.do("author2", "GET", url, nil), 404)
	e.must(e.do("reader", "GET", url, nil), 404)
	e.must(e.do("editor", "GET", url, nil), 200)
	e.must(e.do("admin", "GET", url, nil), 200)
	r := e.must(e.do("author", "GET", url, nil), 200)
	got := r.Body[target].(map[string]any)
	days := got["days"].([]any)
	if len(days) != 1 || days[0].(map[string]any)["views"] != 1.0 || days[0].(map[string]any)["likes"] != 1.0 ||
		got["total"].(map[string]any)["views"] != 1.0 {
		t.Fatal(r.Raw)
	}
	if day := days[0].(map[string]any)["day"].(string); len(day) != 10 {
		t.Fatalf("day = %q", day)
	}
}

func TestStatsForgottenOnDelete(t *testing.T) {
	e := newEnv(t)
	n := e.note("author", map[string]any{"title": "Nota", "status": "published"})
	target := "notes/" + n.Id
	e.must(e.doWith("", visitorHdr("ana"), "POST", "/api/sobremesa/like", map[string]any{"target": target, "liked": true}), 200)
	e.must(e.do("author", "DELETE", notesURL+"/"+n.Id, nil), 204)
	var left int
	e.app.DB().NewQuery("SELECT (SELECT count(*) FROM stats) + (SELECT count(*) FROM stats_daily) + (SELECT count(*) FROM likes)").Row(&left)
	if left != 0 {
		t.Fatalf("%d stat rows left after delete", left)
	}
}
