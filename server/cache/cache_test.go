package cache

import (
	"bytes"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/alicebob/miniredis/v2"
)

func newTest(t *testing.T) (*Client, *miniredis.Miniredis, *bytes.Buffer) {
	mr := miniredis.RunT(t)
	logs := &bytes.Buffer{}
	c, err := New("redis://"+mr.Addr(), slog.New(slog.NewTextHandler(logs, nil)))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { c.Close() })
	return c, mr, logs
}

func TestInvalidateDeletesOnlyItsPrefixes(t *testing.T) {
	c, mr, _ := newTest(t)
	for _, k := range []string{"sm:api:recipes:a", "sm:api:recipes:b", "sm:api:recipes_x:c", "sm:rt:graph:d", "sm:emb:m:e"} {
		mr.Set(k, "1")
	}
	for i := range 1200 { // more than one SCAN page
		mr.Set("sm:api:recipes:n"+string(rune('a'+i%26))+strings.Repeat("z", i/26), "1")
	}
	before := time.Now().UnixMilli()
	c.Invalidate([]string{"sm:api:recipes:", "sm:rt:graph:"}, []string{"recipe:x", "recipes"})
	keys := mr.Keys()
	want := []string{"sm:api:recipes_x:c", "sm:emb:m:e", "sm:tag:recipe:x", "sm:tag:recipes"}
	if strings.Join(keys, " ") != strings.Join(want, " ") {
		t.Fatalf("keys = %v, want %v", keys, want)
	}
	v, _ := mr.Get("sm:tag:recipes")
	if ms, err := strconv.ParseInt(v, 10, 64); err != nil || ms < before || ms > time.Now().UnixMilli() {
		t.Fatalf("sm:tag:recipes = %q, want epoch ms of now", v)
	}
}

func TestSetFreshSkipsAfterInvalidation(t *testing.T) {
	c, mr, _ := newTest(t)
	stamp := c.Stamp("sm:api:recipes:old")
	c.Invalidate([]string{"sm:api:recipes:"}, nil) // a save lands while the response is being computed
	c.SetFresh(stamp, "sm:api:recipes:old", []byte("viejo"), time.Minute)
	if mr.Exists("sm:api:recipes:old") {
		t.Fatal("stored a response computed before the save")
	}
	// a narrower prefix (one person's profile keys) counts too
	stamp = c.Stamp("sm:rt:profiles:u1:a")
	c.Invalidate([]string{"sm:rt:profiles:u1:"}, nil)
	c.SetFresh(stamp, "sm:rt:profiles:u1:a", []byte("viejo"), time.Minute)
	if mr.Exists("sm:rt:profiles:u1:a") {
		t.Fatal("stored a profile response computed before its invalidation")
	}
	c.SetFresh(c.Stamp("sm:api:recipes:new"), "sm:api:recipes:new", []byte("nuevo"), time.Minute)
	if got, st := c.Get("sm:api:recipes:new"); st != Hit || string(got) != "nuevo" || mr.TTL("sm:api:recipes:new") != time.Minute {
		t.Fatalf("fresh response: %q %s", got, st)
	}
}

func TestFailsOpenAndLogsOncePerMinute(t *testing.T) {
	c, mr, logs := newTest(t)
	if _, st := c.Get("nada"); st != Miss {
		t.Fatalf("missing key = %s, want miss", st)
	}
	mr.Close()
	for range 3 {
		if _, st := c.Get("k"); st != Bypass {
			t.Fatalf("down = %s, want bypass", st)
		}
		if _, ok := c.MGet([]string{"k"}); ok {
			t.Fatal("MGet ok while down")
		}
		c.Set("k", []byte("v"), time.Minute)
		c.Invalidate([]string{"sm:api:x:"}, []string{"recipes"})
	}
	if n := strings.Count(logs.String(), "cache unavailable"); n != 1 {
		t.Fatalf("logged %d times, want 1:\n%s", n, logs)
	}

	var off *Client // ENABLE_CACHE=false
	if _, st := off.Get("k"); st != Bypass {
		t.Fatal("nil client is not a bypass")
	}
	off.Invalidate([]string{"sm:"}, []string{"recipes"})
}

func TestMGetAndSetMany(t *testing.T) {
	c, mr, _ := newTest(t)
	c.SetMany(map[string][]byte{"a": []byte("1"), "b": []byte("2")}, 30*time.Second)
	vals, ok := c.MGet([]string{"a", "x", "b"})
	if !ok || string(vals[0]) != "1" || vals[1] != nil || string(vals[2]) != "2" || mr.TTL("b") != 30*time.Second {
		t.Fatalf("MGet = %q %v", vals, ok)
	}
}

func TestPurgerCoalescesRetriesAndBatches(t *testing.T) {
	var mu sync.Mutex
	var bodies []map[string][]string
	fails := 1
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()
		if fails > 0 {
			fails--
			http.Error(w, `{"success":false}`, http.StatusTooManyRequests)
			return
		}
		var b map[string][]string
		json.NewDecoder(r.Body).Decode(&b)
		bodies = append(bodies, b)
	}))
	t.Cleanup(srv.Close)
	logs := &bytes.Buffer{}
	p := &Purger{API: srv.URL, Zone: "z", Token: "t", Delay: 50 * time.Millisecond, Retries: []time.Duration{time.Millisecond},
		Log: slog.New(slog.NewTextHandler(logs, nil)), Client: srv.Client()}

	p.Purge([]string{"recipes", "recipe:a"}, []string{"http://x/a"})
	tags := []string{"recipes"}
	for i := range 40 {
		tags = append(tags, "recipe:"+string(rune('b'+i)))
	}
	p.Purge(tags, nil) // within Delay: same flush
	for deadline := time.Now().Add(2 * time.Second); time.Now().Before(deadline); time.Sleep(10 * time.Millisecond) {
		mu.Lock()
		n := len(bodies)
		mu.Unlock()
		if n == 2 {
			break
		}
	}
	mu.Lock()
	defer mu.Unlock()
	if len(bodies) != 2 || len(bodies[0]["tags"]) != purgeBatch || len(bodies[1]["tags"]) != 42-purgeBatch {
		t.Fatalf("calls = %v (logs: %s)", bodies, logs)
	}
	if logs.Len() != 0 {
		t.Fatalf("a retried failure was logged: %s", logs)
	}
}

func TestPurgerByURL(t *testing.T) {
	got := make(chan map[string][]string, 1)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var b map[string][]string
		json.NewDecoder(r.Body).Decode(&b)
		got <- b
	}))
	t.Cleanup(srv.Close)
	p := &Purger{API: srv.URL, Zone: "z", Token: "t", ByURL: true, Log: slog.Default(), Client: srv.Client()}
	p.Purge([]string{"recipes"}, []string{"http://web/recetas/a"})
	select {
	case b := <-got:
		if len(b["files"]) != 1 || b["files"][0] != "http://web/recetas/a" || b["tags"] != nil {
			t.Fatalf("body = %v", b)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("no purge call")
	}
}
