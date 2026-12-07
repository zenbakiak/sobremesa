package main

import (
	"encoding/json"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"slices"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/alicebob/miniredis/v2"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/subscriptions"
)

// Shared cache (PRD-22, caching.go). Valkey is a miniredis in memory; Cloudflare is a fake purge_cache endpoint.

// fakeCloudflare records the bodies of the purge calls.
type fakeCloudflare struct {
	mu    sync.Mutex
	calls []map[string][]string
	auth  []string
	paths []string
}

func (f *fakeCloudflare) count() int {
	f.mu.Lock()
	defer f.mu.Unlock()
	return len(f.calls)
}

// waitFor polls until some call's field contains item (purges run in the background).
func (f *fakeCloudflare) waitFor(t *testing.T, field, item string) {
	t.Helper()
	for deadline := time.Now().Add(3 * time.Second); time.Now().Before(deadline); time.Sleep(10 * time.Millisecond) {
		f.mu.Lock()
		for _, c := range f.calls {
			if slices.Contains(c[field], item) {
				f.mu.Unlock()
				return
			}
		}
		f.mu.Unlock()
	}
	t.Fatalf("no purge of %s %q; calls: %v", field, item, f.calls)
}

// settle waits until no purge has arrived for 100 ms (earlier saves send theirs in batches), then forgets them.
func (f *fakeCloudflare) settle() {
	for n := -1; ; time.Sleep(100 * time.Millisecond) {
		f.mu.Lock()
		if len(f.calls) == n {
			f.calls = nil
			f.mu.Unlock()
			return
		}
		n = len(f.calls)
		f.mu.Unlock()
	}
}

func startFakeCloudflare(t *testing.T) *fakeCloudflare {
	f := &fakeCloudflare{}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body map[string][]string
		json.NewDecoder(r.Body).Decode(&body)
		f.mu.Lock()
		f.calls, f.auth, f.paths = append(f.calls, body), append(f.auth, r.Header.Get("Authorization")), append(f.paths, r.URL.Path)
		f.mu.Unlock()
		w.Write([]byte(`{"success":true}`))
	}))
	t.Cleanup(srv.Close)
	old := cloudflareAPI
	cloudflareAPI = srv.URL
	t.Cleanup(func() { cloudflareAPI = old })
	return f
}

// cacheEnv is newEnv with the cache on (and Cloudflare in front if cf != nil), plus extra variables.
func cacheEnv(t *testing.T, cf *fakeCloudflare, vars map[string]string) (*env, *miniredis.Miniredis) {
	t.Helper()
	mr := miniredis.RunT(t)
	v := map[string]string{"ENABLE_CACHE": "true", "CACHE_URL": "redis://" + mr.Addr()}
	if cf != nil {
		v["CLOUDFLARE_ZONE_ID"], v["CLOUDFLARE_API_TOKEN"] = "zona", "token-de-purga"
	}
	for k, val := range vars {
		v[k] = val
	}
	return newEnv(t, v), mr
}

func xcache(t *testing.T, r res, want string) {
	t.Helper()
	if got := r.Header.Get("X-Cache"); got != want {
		t.Fatalf("X-Cache = %q, want %q (status %d)", got, want, r.Status)
	}
}

func TestCacheMap(t *testing.T) {
	e := newEnv(t)
	// every cached collection is invalidated by its own saves
	for _, c := range cachedCollections {
		if !slices.Contains(cacheMap[c].api, c) {
			t.Errorf("%s is cached but its saves don't delete sm:api:%s:*", c, c)
		}
	}
	known := []string{"recipes", "notes", "media", "taxonomy", "faq", "slides", "legal", "stats"}
	for name, deps := range cacheMap {
		col, err := e.app.FindCollectionByNameOrId(name)
		if err != nil {
			t.Fatalf("cacheMap names a collection that doesn't exist: %s", name)
		}
		for _, c := range deps.api {
			if !slices.Contains(cachedCollections, c) {
				t.Errorf("%s deletes sm:api:%s:* but %s is not cached", name, c, c)
			}
		}
		for _, tag := range deps.tags(e.app, core.NewRecord(col)) {
			kind, _, _ := strings.Cut(tag, ":")
			if !slices.Contains(known, tag) && kind != "recipe" && kind != "profile" {
				t.Errorf("%s: unknown tag %q (Next and Cloudflare would never use it)", name, tag)
			}
		}
	}

	r := e.recipe("author", map[string]any{"title": "Cabrito"})
	if got := cacheMap["recipes"].tags(e.app, r); !slices.Equal(got, []string{"recipes", "recipe:" + r.Id, "profile:" + e.users["author"].Id}) {
		t.Fatalf("recipe tags = %v", got)
	}
	n := e.note("author2", map[string]any{"recipe": r.Id, "kind": "memory", "body": "La de mi abuela"})
	if got := cacheMap["notes"].tags(e.app, n); !slices.Equal(got, []string{"notes", "recipe:" + r.Id, "profile:" + e.users["author2"].Id}) {
		t.Fatalf("note tags = %v", got)
	}
}

// Criterion 3: the same anonymous GET is a miss and then a hit; with a session it never touches the cache.
func TestCacheHit(t *testing.T) {
	e, mr := cacheEnv(t, nil, nil)
	e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	u := "/api/collections/recipes/records?filter=" + url.QueryEscape(`status = "published"`)

	first := e.must(e.do("", "GET", u, nil), 200)
	xcache(t, first, "miss")
	second := e.must(e.do("", "GET", u, nil), 200)
	xcache(t, second, "hit")
	if second.Raw != first.Raw || second.Header.Get("Content-Type") != "application/json" {
		t.Fatalf("hit differs from miss: %s vs %s", second.Raw, first.Raw)
	}
	if cc := second.Header.Get("Cache-Control"); cc != "private, no-store" {
		t.Fatalf("collections at the edge: Cache-Control = %q", cc)
	}
	xcache(t, e.must(e.do("author", "GET", u, nil), 200), "bypass")
	xcache(t, e.must(e.doWith("", map[string]string{"Cookie": "pb_auth=x"}, "GET", u, nil), 200), "bypass")
	// another query string is another key
	xcache(t, e.must(e.do("", "GET", u+"&perPage=5", nil), 200), "miss")
	// not on the white list: never cached
	xcache(t, e.must(e.do("", "GET", "/api/collections/users/records/"+e.users["author"].Id, nil), 200), "")
	stored := slices.DeleteFunc(mr.Keys(), func(k string) bool { return strings.HasPrefix(k, "sm:tag:") }) // tags: the users' signups
	if len(stored) != 2 || !strings.HasPrefix(stored[0], "sm:api:recipes:") || !strings.HasPrefix(stored[1], "sm:api:recipes:") {
		t.Fatalf("keys = %v, want the two anonymous recipe lists", stored)
	}
}

// Criterion 4: editing a published recipe makes the next anonymous read of the collection and the graph a miss with
// the change, and stamps its tags for Next.
func TestCacheInvalidatesOnSave(t *testing.T) {
	e, mr := cacheEnv(t, nil, nil)
	r := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published", "published_at": "2026-01-01 00:00:00.000Z"})
	list := "/api/collections/recipes/records"
	for _, u := range []string{list, "/api/sobremesa/graph", "/api/sobremesa/recipes/" + r.Id + "/related"} {
		xcache(t, e.must(e.do("", "GET", u, nil), 200), "miss")
		xcache(t, e.must(e.do("", "GET", u, nil), 200), "hit")
	}
	before := time.Now().UnixMilli()

	e.must(e.do("editor", "PATCH", "/api/collections/recipes/records/"+r.Id, map[string]any{"title": "Cabrito al pastor"}), 200)

	for _, u := range []string{list, "/api/sobremesa/graph"} {
		got := e.must(e.do("", "GET", u, nil), 200)
		xcache(t, got, "miss")
		if !strings.Contains(got.Raw, "Cabrito al pastor") {
			t.Fatalf("%s still old: %s", u, got.Raw)
		}
	}
	xcache(t, e.must(e.do("", "GET", "/api/sobremesa/recipes/"+r.Id+"/related", nil), 200), "miss")
	for _, tag := range []string{"recipe:" + r.Id, "recipes", "profile:" + e.users["author"].Id} {
		v, err := mr.Get("sm:tag:" + tag)
		ms, _ := strconv.ParseInt(v, 10, 64)
		if err != nil || ms < before {
			t.Fatalf("sm:tag:%s = %q (%v), want ms ≥ %d", tag, v, err, before)
		}
	}
	// saving something else leaves the recipes alone
	xcache(t, e.must(e.do("", "GET", list, nil), 200), "hit")
	xcache(t, e.must(e.do("", "GET", "/api/collections/faqs/records", nil), 200), "miss")
	e.must(e.do("admin", "POST", "/api/collections/faq_categories/records", map[string]any{"name": "Nueva", "slug": "nueva"}), 200)
	xcache(t, e.must(e.do("", "GET", list, nil), 200), "hit")
	xcache(t, e.must(e.do("", "GET", "/api/collections/faqs/records", nil), 200), "miss")
}

// Criterion 6: the second search of the same text (once normalized) doesn't ask the worker.
func TestCacheEmbeddings(t *testing.T) {
	e, mr := cacheEnv(t, nil, nil)
	var calls atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		json.NewEncoder(w).Encode(map[string]any{"vector": []float32{0.5, -1.25, 2}})
	}))
	t.Cleanup(srv.Close)
	t.Setenv("WORKER_URL", srv.URL)

	// three content words: only those reach the worker (useVector)
	xcache(t, e.must(e.search(url.Values{"q": {"sopa calientita de la abuela"}}), 200), "miss")
	// a different URL (no route hit), same text once lowercased and trimmed
	xcache(t, e.must(e.search(url.Values{"q": {"  Sopa   CALIENTITA  de la abuela "}}), 200), "miss")
	if n := calls.Load(); n != 1 {
		t.Fatalf("worker called %d times, want 1", n)
	}
	if got := embedQuery("sopa calientita de la abuela"); !slices.Equal(got, []float32{0.5, -1.25, 2}) {
		t.Fatalf("cached vector = %v", got)
	}
	key := "sm:emb:" + defaultEmbedModel + ":" + sha("sopa calientita de la abuela")
	if !mr.Exists(key) || mr.TTL(key) != embedTTL {
		t.Fatalf("no %s with a 24 h TTL: %v", key, mr.Keys())
	}
	// another model, another key
	t.Setenv("EMBED_MODEL", "otro")
	embedQuery("sopa calientita de la abuela")
	if n := calls.Load(); n != 2 {
		t.Fatalf("worker called %d times after changing the model, want 2", n)
	}
}

// Criterion 2: a cache that doesn't answer changes nothing but X-Cache.
func TestCacheFailsOpen(t *testing.T) {
	e, mr := cacheEnv(t, nil, nil)
	r := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	u := "/api/collections/recipes/records"
	xcache(t, e.must(e.do("", "GET", u, nil), 200), "miss")
	want := e.must(e.do("", "GET", u, nil), 200)
	xcache(t, want, "hit")

	mr.Close() // the container stops
	start := time.Now()
	got := e.must(e.do("", "GET", u, nil), 200)
	xcache(t, got, "bypass")
	if got.Raw != want.Raw {
		t.Fatalf("bypass = %s, want %s", got.Raw, want.Raw)
	}
	xcache(t, e.must(e.do("", "GET", "/api/sobremesa/graph", nil), 200), "bypass")
	xcache(t, e.must(e.do("", "GET", "/api/sobremesa/stats?targets=recipes/"+r.Id, nil), 200), "bypass")
	e.must(e.do("editor", "PATCH", "/api/collections/recipes/records/"+r.Id, map[string]any{"title": "Cabrito al pastor"}), 200)
	if !strings.Contains(e.must(e.do("", "GET", u, nil), 200).Raw, "Cabrito al pastor") {
		t.Fatal("save not visible without the cache")
	}
	if d := time.Since(start); d > 2*time.Second {
		t.Fatalf("a dead cache cost %v", d)
	}

	// Nothing listening at all from the start.
	e2 := newEnv(t, map[string]string{"ENABLE_CACHE": "true", "CACHE_URL": "redis://127.0.0.1:1"})
	xcache(t, e2.must(e2.do("", "GET", u, nil), 200), "bypass")
}

// Criterion 2: ENABLE_CACHE=false wins over CACHE_URL and Cloudflare: no connection, no cache headers, no purge.
func TestCacheOff(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { ln.Close() })
	var conns atomic.Int32
	go func() {
		for {
			c, err := ln.Accept()
			if err != nil {
				return
			}
			conns.Add(1)
			c.Close()
		}
	}()
	cf := startFakeCloudflare(t)
	e := newEnv(t, map[string]string{"ENABLE_CACHE": "false", "CACHE_URL": "redis://" + ln.Addr().String(),
		"CLOUDFLARE_ZONE_ID": "zona", "CLOUDFLARE_API_TOKEN": "token-de-purga"})
	r := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	for _, u := range []string{"/api/collections/recipes/records", "/api/sobremesa/graph", "/api/sobremesa/search?q=cabrito",
		"/api/sobremesa/profiles/" + e.users["author"].Id, "/api/sobremesa/stats?targets=recipes/" + r.Id} {
		got := e.must(e.do("", "GET", u, nil), 200)
		if got.Header.Get("X-Cache") != "" || got.Header.Get("Cache-Control") != "" || got.Header.Get("Cache-Tag") != "" {
			t.Fatalf("%s: cache headers with the cache off: %v", u, got.Header)
		}
	}
	e.must(e.do("editor", "PATCH", "/api/collections/recipes/records/"+r.Id, map[string]any{"title": "Cabrito al pastor"}), 200)
	time.Sleep(100 * time.Millisecond)
	if n := conns.Load(); n != 0 {
		t.Fatalf("%d connections to the cache", n)
	}
	if n := cf.count(); n != 0 {
		t.Fatalf("%d calls to Cloudflare", n)
	}
}

// Criterion 7: what depends on who asks, or counts something, never writes a key.
func TestCachePrivateWritesNothing(t *testing.T) {
	e, mr := cacheEnv(t, nil, nil)
	r := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	me := e.users["author"].Id
	visitor := map[string]string{"X-Visitor": "visitante-de-prueba-123"}
	before := mr.Keys()

	calls := []struct {
		as, method, url string
		headers         map[string]string
		body            any
	}{
		{"author", "GET", "/api/collections/recipes/records", nil, nil},
		{"author", "GET", "/api/collections/recipes/records/" + r.Id, nil, nil},
		{"author", "GET", "/api/sobremesa/graph", nil, nil},
		{"author", "GET", "/api/sobremesa/search?q=cabrito", nil, nil},
		{"author", "GET", "/api/sobremesa/profiles/" + me, nil, nil},
		{"author", "GET", "/api/sobremesa/profiles/" + me + "/favorites", nil, nil},
		{"", "GET", "/api/sobremesa/memories", visitor, nil},
		{"author", "GET", "/api/sobremesa/likes/mine?type=recipes", nil, nil},
		{"author", "GET", "/api/sobremesa/stats/daily?targets=recipes/" + r.Id, nil, nil},
		{"", "POST", "/api/sobremesa/track", visitor, map[string]any{"event": "view", "targets": []string{"recipes/" + r.Id}}},
		{"", "POST", "/api/sobremesa/like", visitor, map[string]any{"target": "recipes/" + r.Id, "liked": true}},
		{"author", "POST", "/api/sobremesa/account/delete-request", nil, nil},
		{"", "POST", "/api/sobremesa/account/delete", nil, map[string]any{"token": "falso"}},
		{"", "GET", "/api/sobremesa/mail/unsubscribe?token=falso", nil, nil},
		{"admin", "GET", "/api/sobremesa/mail/preview/carta/welcome", nil, nil},
	}
	for _, c := range calls {
		got := e.doWith(c.as, c.headers, c.method, c.url, c.body)
		if got.Status >= 500 {
			t.Fatalf("%s %s: %d %s", c.method, c.url, got.Status, got.Raw)
		}
		if cc := got.Header.Get("Cache-Control"); cc != "private, no-store" {
			t.Errorf("%s %s: Cache-Control = %q", c.method, c.url, cc)
		}
		if x := got.Header.Get("X-Cache"); x == "hit" || x == "miss" {
			t.Errorf("%s %s: X-Cache = %q", c.method, c.url, x)
		}
	}
	if after := mr.Keys(); !slices.Equal(after, before) {
		t.Fatalf("keys written: %v → %v", before, after)
	}
}

// Criterion 8: totals are read from SQLite once per 30 s; the caller's heart is always live.
func TestCacheStats(t *testing.T) {
	e, mr := cacheEnv(t, nil, nil)
	r := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	target := "recipes/" + r.Id
	visitor := map[string]string{"X-Visitor": "visitante-de-prueba-123"}
	stats := func() (map[string]any, res) {
		got := e.must(e.doWith("", visitor, "GET", "/api/sobremesa/stats?targets="+target+",notes/nada", nil), 200)
		row, _ := got.Body[target].(map[string]any)
		return row, got
	}

	row, got := stats()
	xcache(t, got, "miss")
	if row["views"] != 0.0 || row["liked"] != false {
		t.Fatalf("first read = %v", row)
	}
	if mr.TTL("sm:stats:"+target) != statsTTL || !mr.Exists("sm:stats:notes/nada") {
		t.Fatalf("totals not kept for 30 s: %v", mr.Keys())
	}
	// SQLite changes behind the cache: the totals don't move for 30 s…
	if err := bump(e.app, target, statsDay(time.Now()), "views", 7); err != nil {
		t.Fatal(err)
	}
	e.must(e.doWith("", visitor, "POST", "/api/sobremesa/like", map[string]any{"target": target, "liked": true}), 200)
	row, got = stats()
	xcache(t, got, "hit")
	if row["views"] != 0.0 {
		t.Fatalf("totals read from SQLite again: %v", row)
	}
	// …but the heart is the caller's and shows at once.
	if row["liked"] != true {
		t.Fatalf("liked not live: %v", row)
	}
	mr.FastForward(31 * time.Second)
	row, got = stats()
	xcache(t, got, "miss")
	if row["views"] != 7.0 || row["likes"] != 1.0 || row["liked"] != true {
		t.Fatalf("after 30 s = %v", row)
	}
}

// Criterion 9: the public routes go to the edge with their tags, the rest is private, and a save purges Cloudflare.
func TestCacheEdge(t *testing.T) {
	cf := startFakeCloudflare(t)
	e, _ := cacheEnv(t, cf, nil)
	r := e.recipe("author", map[string]any{"title": "Cabrito", "slug": "cabrito", "status": "published"})
	me := e.users["author"].Id
	edge := map[string]string{
		"/api/sobremesa/graph":                        "recipes,notes,taxonomy",
		"/api/sobremesa/search?q=cabrito":             "recipes,taxonomy",
		"/api/sobremesa/recipes/" + r.Id + "/related": "recipes,recipe:" + r.Id + ",taxonomy",
		"/api/sobremesa/profiles/" + me:               "profile:" + me + ",recipes,notes",
	}
	for u, tags := range edge {
		for _, want := range []string{"miss", "hit"} {
			got := e.must(e.do("", "GET", u, nil), 200)
			xcache(t, got, want)
			if cc := got.Header.Get("Cache-Control"); cc != edgeCacheControl {
				t.Errorf("%s: Cache-Control = %q", u, cc)
			}
			if ct := got.Header.Get("Cache-Tag"); ct != tags {
				t.Errorf("%s: Cache-Tag = %q, want %q", u, ct, tags)
			}
		}
	}
	// they carry the caller's hearts, bookmarks or own list, and Cloudflare keys only by URL: Valkey only
	for _, u := range []string{"/api/sobremesa/memories", "/api/sobremesa/profiles/" + me + "/favorites"} {
		for _, want := range []string{"miss", "hit"} {
			got := e.must(e.do("", "GET", u, nil), 200)
			xcache(t, got, want)
			if got.Header.Get("Cache-Control") != "" || got.Header.Get("Cache-Tag") != "" {
				t.Errorf("%s at the edge: %v", u, got.Header)
			}
		}
	}
	for _, u := range []string{"/api/collections/recipes/records", "/api/sobremesa/stats?targets=recipes/" + r.Id} {
		got := e.must(e.do("", "GET", u, nil), 200)
		if cc := got.Header.Get("Cache-Control"); cc != "private, no-store" || got.Header.Get("Cache-Tag") != "" {
			t.Errorf("%s at the edge: %v", u, got.Header)
		}
	}
	// a 404 is never kept, here or at the edge
	missing := e.must(e.do("", "GET", "/api/sobremesa/recipes/nada/related", nil), 404)
	if cc := missing.Header.Get("Cache-Control"); cc != "private, no-store" || missing.Header.Get("Cache-Tag") != "" {
		t.Errorf("404 at the edge: %v", missing.Header)
	}
	xcache(t, missing, "bypass")

	e.must(e.do("editor", "PATCH", "/api/collections/recipes/records/"+r.Id, map[string]any{"title": "Cabrito al pastor"}), 200)
	cf.waitFor(t, "tags", "recipe:"+r.Id)
	cf.waitFor(t, "tags", "profile:"+me)
	cf.mu.Lock()
	if cf.auth[0] != "Bearer token-de-purga" || cf.paths[0] != "/zones/zona/purge_cache" {
		t.Errorf("purge call: %s %s", cf.auth[0], cf.paths[0])
	}
	cf.mu.Unlock()
}

// A heart (given or taken back) makes the counters of /memories and the giver's favourites stale in Valkey.
func TestCacheLikeInvalidates(t *testing.T) {
	e, mr := cacheEnv(t, nil, nil)
	r := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	n := e.note("author", map[string]any{"recipe": r.Id, "kind": "memory", "body": "La de mi abuela", "status": "published"})
	other := e.recipe("author", map[string]any{"title": "Glorias", "status": "published"})
	reader := e.users["reader"].Id
	memories, favs := "/api/sobremesa/memories", "/api/sobremesa/profiles/"+reader+"/favorites"
	ownerProfile := "/api/sobremesa/profiles/" + e.users["author2"].Id + "/favorites"
	for _, u := range []string{memories, favs, ownerProfile} {
		xcache(t, e.must(e.do("", "GET", u, nil), 200), "miss")
		xcache(t, e.must(e.do("", "GET", u, nil), 200), "hit")
	}
	likes := func() any {
		got := e.must(e.do("", "GET", memories, nil), 200)
		return got.items()[0]["stats"].(map[string]any)["likes"]
	}

	for _, k := range mr.Keys() { // the signups of newEnv stamped every profile
		if strings.HasPrefix(k, "sm:tag:profile:") {
			mr.Del(k)
		}
	}
	e.must(e.do("reader", "POST", "/api/sobremesa/like", map[string]any{"target": "notes/" + n.Id, "liked": true}), 200)
	e.must(e.do("reader", "POST", "/api/sobremesa/like", map[string]any{"target": "recipes/" + other.Id, "liked": true}), 200)
	if got := likes(); got != 1.0 {
		t.Fatalf("memories likes = %v after a heart, want 1", got)
	}
	if !mr.Exists("sm:tag:profile:"+reader) || mr.Exists("sm:tag:profile:"+e.users["author2"].Id) {
		t.Fatalf("Next's tag of the giver's favourites not stamped (only theirs): %v", mr.Keys())
	}
	got := e.must(e.do("", "GET", favs, nil), 200)
	xcache(t, got, "miss")
	if titles := got.titles(); !equal(titles, []string{"Glorias"}) {
		t.Fatalf("favorites = %v", titles)
	}
	xcache(t, e.must(e.do("", "GET", ownerProfile, nil), 200), "hit") // someone else's favourites stay

	// anonymous hearts too, and taking one back
	visitor := map[string]string{"X-Visitor": "visitante-de-prueba-123"}
	e.must(e.doWith("", visitor, "POST", "/api/sobremesa/like", map[string]any{"target": "notes/" + n.Id, "liked": true}), 200)
	if got := likes(); got != 2.0 {
		t.Fatalf("memories likes = %v after an anonymous heart, want 2", got)
	}
	e.must(e.do("reader", "POST", "/api/sobremesa/like", map[string]any{"target": "notes/" + n.Id, "liked": false}), 200)
	if got := likes(); got != 1.0 {
		t.Fatalf("memories likes = %v after taking one back, want 1", got)
	}
	// the same state twice changes nothing and deletes nothing
	keys := mr.Keys()
	e.must(e.do("reader", "POST", "/api/sobremesa/like", map[string]any{"target": "notes/" + n.Id, "liked": false}), 200)
	if after := mr.Keys(); !slices.Equal(after, keys) {
		t.Fatalf("a no-op heart deleted keys: %v → %v", keys, after)
	}
}

// LiveRefresh reloads a page when PocketBase broadcasts the record: by then the keys must be gone and sm:tag:* written,
// or Next would render the old version again. PocketBase broadcasts from its own OnModelAfter*Success handler
// (apis/realtime.go, priority -99, bound by the router after the record proxy hook of core/record_model.go, same
// priority), which runs only when the OnRecordAfter*Success chain calls e.Next(); invalidateCache does its work first.
func TestCacheInvalidatesBeforeRealtime(t *testing.T) {
	e, mr := cacheEnv(t, nil, nil)
	r := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	list := "/api/collections/recipes/records"
	xcache(t, e.must(e.do("", "GET", list, nil), 200), "miss")
	mr.Del("sm:tag:recipe:" + r.Id)

	c := &snoopClient{DefaultClient: subscriptions.NewDefaultClient(), snap: func() string {
		cached := slices.ContainsFunc(mr.Keys(), func(k string) bool { return strings.HasPrefix(k, "sm:api:recipes:") })
		return strconv.FormatBool(mr.Exists("sm:tag:recipe:"+r.Id)) + "/" + strconv.FormatBool(cached)
	}}
	c.Subscribe("recipes/" + r.Id)
	e.app.SubscriptionsBroker().Register(c)
	t.Cleanup(func() { e.app.SubscriptionsBroker().Unregister(c.Id()) })
	go func() {
		for range c.Channel() {
		}
	}()

	e.must(e.do("editor", "PATCH", list+"/"+r.Id, map[string]any{"title": "Cabrito al pastor"}), 200)
	c.mu.Lock()
	defer c.mu.Unlock()
	if len(c.seen) == 0 {
		t.Fatal("no realtime broadcast")
	}
	if c.seen[0] != "true/false" {
		t.Fatalf("at broadcast time tag/old key cached = %s, want true/false", c.seen[0])
	}
}

// snoopClient records the cache's state when the realtime broadcast checks its subscriptions (synchronously,
// before the message is sent).
type snoopClient struct {
	*subscriptions.DefaultClient
	snap func() string
	mu   sync.Mutex
	seen []string
}

func (c *snoopClient) Subscriptions(prefixes ...string) map[string]subscriptions.SubscriptionOptions {
	subs := c.DefaultClient.Subscriptions(prefixes...)
	if len(subs) > 0 {
		c.mu.Lock()
		c.seen = append(c.seen, c.snap())
		c.mu.Unlock()
	}
	return subs
}

func TestCacheEdgePurgeByURL(t *testing.T) {
	cf := startFakeCloudflare(t)
	e, _ := cacheEnv(t, cf, map[string]string{"CLOUDFLARE_PURGE": "urls"})
	r := e.recipe("author", map[string]any{"title": "Cabrito", "slug": "cabrito", "status": "published"})
	cf.waitFor(t, "files", "http://web.test/recetas/cabrito")
	cf.waitFor(t, "files", "http://api.test/api/sobremesa/recipes/"+r.Id+"/related")
	cf.waitFor(t, "files", "http://web.test/perfil/"+e.users["author"].Id)

	// an admin renaming a recipe's slug purges the old URL too (there are no redirects: it just stops existing)
	cf.settle() // the old URL was purged when the recipe was created
	e.must(e.do("admin", "PATCH", "/api/collections/recipes/records/"+r.Id, map[string]any{"slug": "cabrito-al-pastor"}), 200)
	cf.waitFor(t, "files", "http://web.test/recetas/cabrito-al-pastor")
	cf.waitFor(t, "files", "http://web.test/recetas/cabrito-al-pastor/memorias")
	cf.waitFor(t, "files", "http://web.test/recetas/cabrito")
	cf.waitFor(t, "files", "http://web.test/recetas/cabrito/memorias")

	// a legal page lives at /<slug>; renaming the slug purges the old URL too
	p, err := e.app.FindFirstRecordByData("legal_pages", "slug", "aviso-de-privacidad")
	if err != nil {
		t.Fatal(err)
	}
	e.must(e.do("admin", "PATCH", "/api/collections/legal_pages/records/"+p.Id, map[string]any{"slug": "privacidad"}), 200)
	cf.waitFor(t, "files", "http://web.test/privacidad")
	cf.waitFor(t, "files", "http://web.test/aviso-de-privacidad")
}

// Without Cloudflare credentials the cache stays in Valkey: no s-maxage (nobody would purge the edge).
func TestCacheNoEdgeWithoutCloudflare(t *testing.T) {
	e, _ := cacheEnv(t, nil, nil)
	got := e.must(e.do("", "GET", "/api/sobremesa/graph", nil), 200)
	xcache(t, got, "miss")
	if got.Header.Get("Cache-Control") != "" || got.Header.Get("Cache-Tag") != "" {
		t.Fatalf("edge headers without Cloudflare: %v", got.Header)
	}
}

// Favourites expand terms.taxonomy, so hiding a taxonomy makes them stale in Valkey (taxonomyDeps.routes).
func TestCacheTaxonomyInvalidatesFavorites(t *testing.T) {
	e, _ := cacheEnv(t, nil, nil)
	r := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published", "terms": []string{e.termID("season", "winter")}})
	e.heart("reader", "recipes/"+r.Id, "2026-01-01")
	favs := "/api/sobremesa/profiles/" + e.users["reader"].Id + "/favorites"
	xcache(t, e.must(e.do("", "GET", favs, nil), 200), "miss")
	xcache(t, e.must(e.do("", "GET", favs, nil), 200), "hit")

	season, err := e.app.FindFirstRecordByData("taxonomies", "key", "season")
	if err != nil {
		t.Fatal(err)
	}
	e.must(e.do("admin", "PATCH", "/api/collections/taxonomies/records/"+season.Id, map[string]any{"hidden": true}), 200)

	got := e.must(e.do("", "GET", favs, nil), 200)
	xcache(t, got, "miss")
	if hidden := termsHidden(t, got.items()[0]); !slices.Equal(hidden, []any{true}) {
		t.Fatalf("favorites after hiding the taxonomy: expand terms.taxonomy.hidden = %v", hidden)
	}
}
