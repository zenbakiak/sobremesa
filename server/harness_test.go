package main

import (
	"bytes"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tests"
)

// env is a real Sobremesa server for one test: all migrations applied (schema, taxonomy, USDA catalog),
// hooks and routes registered, one user per role. Requests go through the full PocketBase router,
// so API rules, hooks and routes are exercised exactly as in production.
type env struct {
	t     *testing.T
	app   *tests.TestApp
	mux   http.Handler
	users map[string]*core.Record // by role: reader, author, author2, editor, admin
	tok   map[string]string       // auth tokens by the same keys; "" = anonymous
}

// vars overrides the environment the server starts with (the cache reads ENABLE_CACHE, CACHE_URL… at serve time).
func newEnv(t *testing.T, vars ...map[string]string) *env {
	t.Helper()
	t.Setenv("WORKER_URL", "http://127.0.0.1:1") // no worker unless a test starts a fake one
	t.Setenv("PUBLIC_APP_URL", "http://web.test")
	t.Setenv("PUBLIC_PB_URL", "http://api.test")
	for _, k := range []string{"ENABLE_CACHE", "CACHE_URL", "CLOUDFLARE_ZONE_ID", "CLOUDFLARE_API_TOKEN", "CLOUDFLARE_PURGE"} {
		t.Setenv(k, "") // no cache unless a test asks for one (caching_test.go)
	}
	for _, v := range vars {
		for k, val := range v {
			t.Setenv(k, val)
		}
	}
	purgeDelay, purgeRetries = 0, []time.Duration{10 * time.Millisecond}
	mailPause = 0
	vectors = &vectorIndex{v: map[string][]float32{}}

	app, err := tests.NewTestApp(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(app.Cleanup)
	register(app)

	router, err := apis.NewRouter(app)
	if err != nil {
		t.Fatal(err)
	}
	var mux http.Handler
	err = app.OnServe().Trigger(&core.ServeEvent{App: app, Router: router}, func(se *core.ServeEvent) error {
		mux, err = se.Router.BuildMux()
		return err
	})
	if err != nil {
		t.Fatal(err)
	}

	e := &env{t: t, app: app, mux: mux, users: map[string]*core.Record{}, tok: map[string]string{"": ""}}
	users, _ := app.FindCollectionByNameOrId("users")
	for key, role := range map[string]string{"reader": "reader", "author": "author", "author2": "author", "editor": "editor", "admin": "admin"} {
		u := core.NewRecord(users)
		u.SetEmail(key + "@test.mx")
		u.SetPassword("secreto123")
		u.Set("name", key)
		u.Set("role", role)
		u.SetVerified(true) // creating recipes and notes needs a verified email (migrations/9j_mail.go)
		if err := app.Save(u); err != nil {
			t.Fatal(err)
		}
		// the create hook forces new users to "author"; set the real role afterwards
		u.Set("role", role)
		if err := app.Save(u); err != nil {
			t.Fatal(err)
		}
		tok, err := u.NewAuthToken()
		if err != nil {
			t.Fatal(err)
		}
		e.users[key], e.tok[key] = u, tok
	}
	return e
}

// res is a decoded JSON response.
type res struct {
	Status int
	Body   map[string]any
	Raw    string
	Header http.Header
}

func (r res) str(k string) string { s, _ := r.Body[k].(string); return s }

func (r res) items() []map[string]any {
	list, _ := r.Body["items"].([]any)
	out := make([]map[string]any, len(list))
	for i, it := range list {
		out[i], _ = it.(map[string]any)
	}
	return out
}

func (r res) titles() []string {
	out := []string{}
	for _, it := range r.items() {
		out = append(out, it["title"].(string))
	}
	return out
}

// do sends a request as `as` ("" = anonymous). body: nil, a map (JSON) or *multipart form.
func (e *env) do(as, method, url string, body any) res {
	e.t.Helper()
	return e.doWith(as, nil, method, url, body)
}

// doWith is do with extra request headers (X-Visitor, User-Agent…).
func (e *env) doWith(as string, headers map[string]string, method, url string, body any) res {
	e.t.Helper()
	var rd io.Reader
	ctype := ""
	switch b := body.(type) {
	case nil:
	case form:
		rd, ctype = b.buf, b.ctype
	default:
		j, _ := json.Marshal(b)
		rd, ctype = bytes.NewReader(j), "application/json"
	}
	req := httptest.NewRequest(method, url, rd)
	if ctype != "" {
		req.Header.Set("Content-Type", ctype)
	}
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	if tok := e.tok[as]; tok != "" {
		req.Header.Set("Authorization", tok)
	}
	rec := httptest.NewRecorder()
	e.mux.ServeHTTP(rec, req)
	out := res{Status: rec.Code, Raw: rec.Body.String(), Header: rec.Header()}
	json.Unmarshal(rec.Body.Bytes(), &out.Body)
	return out
}

func (e *env) must(r res, status int) res {
	e.t.Helper()
	if r.Status != status {
		e.t.Fatalf("status %d, want %d: %s", r.Status, status, r.Raw)
	}
	return r
}

// form is a multipart body (file uploads).
type form struct {
	buf   *bytes.Buffer
	ctype string
}

func multipartForm(fields map[string]string, fileField, fileName, contentType string, data []byte) form {
	buf := &bytes.Buffer{}
	w := multipart.NewWriter(buf)
	for k, v := range fields {
		w.WriteField(k, v)
	}
	h := make(map[string][]string)
	h["Content-Disposition"] = []string{`form-data; name="` + fileField + `"; filename="` + fileName + `"`}
	h["Content-Type"] = []string{contentType}
	part, _ := w.CreatePart(h)
	part.Write(data)
	w.Close()
	return form{buf, w.FormDataContentType()}
}

// id helpers ------------------------------------------------------------------

func (e *env) termID(taxonomy, key string) string {
	e.t.Helper()
	r, err := e.app.FindFirstRecordByFilter("terms", "taxonomy.key = {:t} && key = {:k}", map[string]any{"t": taxonomy, "k": key})
	if err != nil {
		e.t.Fatalf("term %s:%s: %v", taxonomy, key, err)
	}
	return r.Id
}

func (e *env) ingredientID(key string) string {
	e.t.Helper()
	r, err := e.app.FindFirstRecordByData("ingredients", "key", key)
	if err != nil {
		e.t.Fatalf("ingredient %s: %v", key, err)
	}
	return r.Id
}

// recipe creates a recipe directly (no API rules), as `author`, with the given fields.
func (e *env) recipe(author string, fields map[string]any) *core.Record {
	e.t.Helper()
	col, _ := e.app.FindCollectionByNameOrId("recipes")
	r := core.NewRecord(col)
	r.Set("author", e.users[author].Id)
	r.Set("status", "draft")
	r.Load(fields)
	if err := e.app.Save(r); err != nil {
		e.t.Fatal(err)
	}
	return r
}

// note creates a note directly (no API rules), as `author`, with the given fields.
func (e *env) note(author string, fields map[string]any) *core.Record {
	e.t.Helper()
	col, _ := e.app.FindCollectionByNameOrId("notes")
	n := core.NewRecord(col)
	n.Set("author", e.users[author].Id)
	n.Set("status", "draft")
	n.Load(fields)
	if err := e.app.Save(n); err != nil {
		e.t.Fatal(err)
	}
	return n
}

func (e *env) reload(r *core.Record) *core.Record {
	e.t.Helper()
	fresh, err := e.app.FindRecordById(r.Collection().Name, r.Id)
	if err != nil {
		e.t.Fatal(err)
	}
	return fresh
}

func line(qty float64, unit, ingredientID, text string) map[string]any {
	l := map[string]any{"quantity": qty, "text": text}
	if unit != "" {
		l["unit"] = unit
	}
	if ingredientID != "" {
		l["ingredient"] = ingredientID
	}
	return l
}

func contains(list []string, s string) bool {
	for _, x := range list {
		if x == s {
			return true
		}
	}
	return false
}
