package main

import (
	"maps"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/router"
	"github.com/pocketbase/pocketbase/tools/subscriptions"
)

const (
	adminRecipesURL = "/api/sobremesa/admin/recipes"
	adminUsersURL   = "/api/sobremesa/admin/users"
)

func ids(r res) []string {
	out := []string{}
	for _, it := range r.items() {
		out = append(out, it["id"].(string))
	}
	return out
}

func TestAdminRoutesOnlyForAdmins(t *testing.T) {
	e := newEnv(t)
	routes := [][2]string{{"GET", adminRecipesURL}, {"POST", adminRecipesURL + "/batch"}, {"GET", adminUsersURL}, {"POST", adminUsersURL + "/batch"}}
	body := map[string]any{"ids": []string{e.users["author"].Id}, "action": "suspend"}
	for _, rt := range routes {
		for _, as := range []string{"", "reader", "author", "editor"} {
			e.must(e.do(as, rt[0], rt[1], body), 403)
		}
	}
	if e.users["author"].GetBool("suspended") || e.reload(e.users["author"]).GetBool("suspended") {
		t.Fatal("a non-admin batch suspended someone")
	}
	e.must(e.do("admin", "GET", adminRecipesURL, nil), 200)
	e.must(e.do("admin", "GET", adminUsersURL, nil), 200)
}

func TestAdminRecipesList(t *testing.T) {
	e := newEnv(t)
	region, town := e.state(), e.town()
	a := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published", "terms": []string{region, town}})
	b := e.recipe("author2", map[string]any{"title": "Asado de puerco", "status": "in_review", "terms": []string{region}})
	c := e.recipe("editor", map[string]any{"title": "Machacado", "status": "archived"})
	// a draft is its author's work in progress: never listed, whatever the filters (PRD-25, "Privacidad")
	d := e.recipe("author", map[string]any{"title": "Cabrito en borrador", "terms": []string{region, town}})
	for _, s := range []struct {
		id                 string
		imp, views, hearts int
	}{{a.Id, 10, 7, 3}, {b.Id, 1, 2, 9}, {c.Id, 5, 5, 0}, {d.Id, 99, 99, 99}} {
		if _, err := e.app.DB().Insert("stats", dbx.Params{"target": "recipes/" + s.id, "impressions": s.imp, "views": s.views, "likes": s.hearts}).Execute(); err != nil {
			t.Fatal(err)
		}
	}
	bookmarks, _ := e.app.FindCollectionByNameOrId("bookmarks")
	for _, u := range []string{"reader", "admin"} {
		bm := core.NewRecord(bookmarks)
		bm.Set("user", e.users[u].Id)
		bm.Set("target", "recipes/"+a.Id)
		if err := e.app.Save(bm); err != nil {
			t.Fatal(err)
		}
	}
	e.note("reader", map[string]any{"recipe": a.Id, "body": "Una memoria"})
	e.note("reader", map[string]any{"recipe": a.Id, "body": "Otra"})
	e.note("reader", map[string]any{"recipe": b.Id, "body": "De otra receta"})

	r := e.must(e.do("admin", "GET", adminRecipesURL+"?sort=title", nil), 200)
	if got := r.titles(); !slices.Equal(got, []string{"Asado de puerco", "Cabrito"}) { // no draft, no archived
		t.Fatalf("sort=title: %v", got)
	}
	if r.Body["totalItems"] != float64(2) || r.Body["totalPages"] != float64(1) || r.Body["perPage"] != float64(25) {
		t.Fatalf("paging: %v", r.Body)
	}
	row := r.items()[1]
	want := map[string]any{"id": a.Id, "status": "published", "impressions": float64(10), "views": float64(7), "likes": float64(3), "saves": float64(2), "memories": float64(2)}
	for k, v := range want {
		if row[k] != v {
			t.Fatalf("%s = %v, want %v (%v)", k, row[k], v, row)
		}
	}
	if au := row["author"].(map[string]any); au["id"] != e.users["author"].Id || au["name"] != "author" {
		t.Fatalf("author: %v", row["author"])
	}
	if terms := row["terms"].([]any); len(terms) != 2 || terms[0].(map[string]any)["id"] != region || terms[0].(map[string]any)["taxonomy"] == "" {
		t.Fatalf("terms: %v", terms)
	}
	if row := r.items()[0]; row["saves"] != float64(0) || row["memories"] != float64(1) || row["slug"] == nil || row["updated"] == "" {
		t.Fatalf("row b: %v", row)
	}

	cases := map[string][]string{
		"?sort=-title":                               {a.Id, b.Id},
		"?sort=-views":                               {a.Id, b.Id},
		"?sort=views":                                {b.Id, a.Id},
		"?sort=-likes":                               {b.Id, a.Id},
		"?sort=title&status=in_review":               {b.Id},
		"?sort=title&status=published":               {a.Id},
		"?sort=title&status=archived":                {c.Id},
		"?sort=title&author=" + e.users["editor"].Id: {}, // archived only when asked for
		"?sort=title&author=" + e.users["editor"].Id + "&status=archived": {c.Id},
		"?sort=title&author=" + e.users["author"].Id:                      {a.Id},
		"?sort=title&q=cabr":                       {a.Id},
		"?sort=title&q=author2":                    {b.Id}, // by the author's name
		"?sort=title&terms=" + region:              {b.Id, a.Id},
		"?sort=title&terms=" + region + "," + town: {a.Id}, // every chosen term
		"?sort=title&perPage=1&page=2":             {a.Id},
	}
	for q, want := range cases {
		got := e.must(e.do("admin", "GET", adminRecipesURL+q, nil), 200)
		if !slices.Equal(ids(got), want) || got.Body["totalItems"] != float64(len(want)) && !strings.Contains(q, "perPage") {
			t.Errorf("%s: %v (totalItems %v), want %v", q, ids(got), got.Body["totalItems"], want)
		}
	}
	for _, bad := range []string{"draft", "gone"} {
		if got := e.must(e.do("admin", "GET", adminRecipesURL+"?status="+bad, nil), 400); got.str("message") != "Estado no válido." {
			t.Errorf("status=%s: %s", bad, got.Raw)
		}
	}
	for _, r := range []*core.Record{b, d} { // the draft is the most recent, and still not listed
		r.Set("summary", "más reciente")
		if err := e.app.Save(r); err != nil {
			t.Fatal(err)
		}
	}
	if got := ids(e.must(e.do("admin", "GET", adminRecipesURL, nil), 200)); got[0] != b.Id { // default: -updated
		t.Fatalf("default sort: %v", got)
	}
	if r := e.must(e.do("admin", "GET", adminRecipesURL+"?perPage=1", nil), 200); r.Body["totalPages"] != float64(2) {
		t.Fatalf("totalPages: %v", r.Body)
	}
	e.must(e.do("admin", "GET", adminRecipesURL+"?sort=status", nil), 400)
}

func TestAdminRecipesBatch(t *testing.T) {
	e := newEnv(t)
	ready := e.apiDraft("author", "Cabrito")
	rec := e.byID(ready)
	rec.Load(e.complete())
	rec.Set("status", "in_review")
	if err := e.app.Save(rec); err != nil {
		t.Fatal(err)
	}
	bare := e.recipe("author2", map[string]any{"title": "Sin datos", "status": "archived"})
	url := adminRecipesURL + "/batch"
	batch := func(action, value string, list ...string) res {
		return e.must(e.do("admin", "POST", url, map[string]any{"ids": list, "action": action, "value": value}), 200)
	}

	r := batch("status", "published", ready, bare.Id, "nope")
	if got := r.Body["ok"].([]any); len(got) != 1 || got[0] != ready {
		t.Fatalf("ok: %v", r.Raw)
	}
	failed := map[string]string{}
	for _, f := range r.Body["failed"].([]any) {
		failed[f.(map[string]any)["id"].(string)] = f.(map[string]any)["error"].(string)
	}
	if failed["nope"] != "No existe." || failed[bare.Id] != "Faltan datos: cover, ingredients_text, instructions, memory, servings, shared_by, sharer_story, terms." {
		t.Fatalf("failed: %v", failed)
	}
	pub := e.byID(ready)
	if pub.GetString("status") != "published" || pub.GetDateTime("published_at").IsZero() || pub.GetString("slug") == "" {
		t.Fatalf("published through the save hooks: %v", pub)
	}
	e.must(e.do("", "GET", recipesURL+"/"+ready, nil), 200)
	if e.byID(bare.Id).GetString("status") != "archived" {
		t.Fatal("an incomplete recipe was published")
	}
	if r := batch("status", "in_review", bare.Id); len(r.Body["failed"].([]any)) != 1 {
		t.Fatalf("in_review needs the same data: %v", r.Raw)
	}
	r = batch("status", "archived", ready, bare.Id)
	if len(r.Body["ok"].([]any)) != 2 || e.byID(bare.Id).GetString("status") != "archived" || e.byID(ready).GetString("status") != "archived" {
		t.Fatalf("archive: %v", r.Raw)
	}
	e.must(e.do("", "GET", recipesURL+"/"+ready, nil), 404)
	// already in that status: nothing to check (older published recipes may lack today's required data)
	old := e.recipe("author", map[string]any{"title": "Publicada antes", "status": "published"})
	if r := batch("status", "published", old.Id); len(r.Body["ok"].([]any)) != 1 {
		t.Fatalf("same status: %v", r.Raw)
	}

	term := e.town()
	batch("add_term", term, ready, bare.Id)
	before := e.byID(ready).GetString("updated")
	batch("add_term", term, ready) // already there: stays once, and the recipe isn't saved again
	if e.byID(ready).GetString("updated") != before {
		t.Fatal("an unchanged recipe was saved")
	}
	var raw string
	if err := e.app.DB().Select("terms").From("recipes").Where(dbx.HashExp{"id": ready}).Row(&raw); err != nil {
		t.Fatal(err)
	}
	if raw != `["`+e.state()+`","`+term+`"]` {
		t.Fatalf("terms column: %s", raw)
	}
	if !slices.Contains(e.byID(bare.Id).GetStringSlice("terms"), term) {
		t.Fatal("term not added")
	}
	batch("remove_term", term, ready, bare.Id)
	if slices.Contains(e.byID(ready).GetStringSlice("terms"), term) || len(e.byID(bare.Id).GetStringSlice("terms")) != 0 {
		t.Fatal("term not removed")
	}

	batch("author", e.users["editor"].Id, ready, bare.Id)
	if e.byID(ready).GetString("author") != e.users["editor"].Id || e.byID(bare.Id).GetString("author") != e.users["editor"].Id {
		t.Fatal("author not changed")
	}
	for _, field := range []string{"suspended", "deleted"} {
		u := e.users["reader"]
		u.Set(field, true)
		if err := e.app.Save(u); err != nil {
			t.Fatal(err)
		}
		e.must(e.do("admin", "POST", url, map[string]any{"ids": []string{ready}, "action": "author", "value": u.Id}), 400)
		u.Set(field, false)
		if err := e.app.Save(u); err != nil {
			t.Fatal(err)
		}
	}

	// a draft is never acted on, and fails just like an id that doesn't exist; sending one to draft is allowed
	draft := e.recipe("author", map[string]any{"title": "Borrador"})
	for _, act := range [][2]string{{"status", "published"}, {"status", "archived"}, {"add_term", term}, {"author", e.users["editor"].Id}} {
		r := batch(act[0], act[1], draft.Id, "nope")
		got := map[string]any{}
		for _, f := range r.Body["failed"].([]any) {
			got[f.(map[string]any)["id"].(string)] = f
		}
		if len(r.Body["ok"].([]any)) != 0 || len(got) != 2 ||
			!maps.Equal(got[draft.Id].(map[string]any), map[string]any{"id": draft.Id, "error": "No existe."}) ||
			!maps.Equal(got["nope"].(map[string]any), map[string]any{"id": "nope", "error": "No existe."}) {
			t.Errorf("%v on a draft: %s", act, r.Raw)
		}
	}
	if got := e.byID(draft.Id); got.GetString("status") != "draft" || got.GetString("author") != e.users["author"].Id || len(got.GetStringSlice("terms")) != 0 {
		t.Fatalf("a draft changed: %v", got)
	}
	if r := batch("status", "draft", ready); len(r.Body["ok"].([]any)) != 1 || e.byID(ready).GetString("status") != "draft" {
		t.Fatalf("to draft: %s", r.Raw)
	}
	if r := batch("status", "archived", ready); len(r.Body["failed"].([]any)) != 1 {
		t.Fatalf("a recipe sent to draft is still acted on: %s", r.Raw)
	}

	for _, bad := range []map[string]any{
		{"ids": []string{ready}, "action": "delete"},
		{"ids": []string{ready}, "action": "status", "value": "deleted"},
		{"ids": []string{ready}, "action": "add_term", "value": "nope"},
		{"ids": []string{ready}, "action": "author", "value": "nope"},
		{"ids": []string{}, "action": "status", "value": "draft"},
	} {
		e.must(e.do("admin", "POST", url, bad), 400)
	}
	if _, err := e.app.FindRecordById("recipes", ready); err != nil {
		t.Fatal("a recipe disappeared")
	}
}

func TestAdminUsersList(t *testing.T) {
	e := newEnv(t)
	e.recipe("author", map[string]any{"title": "Una"})
	e.recipe("author", map[string]any{"title": "Dos"})
	e.note("author", map[string]any{"body": "memoria"})
	sus, del := e.users["reader"], e.users["author2"]
	sus.Set("suspended", true)
	del.Set("deleted", true)
	del.Set("suspended", true) // cancelled wins: it doesn't list as suspended
	for _, u := range []*core.Record{sus, del} {
		if err := e.app.Save(u); err != nil {
			t.Fatal(err)
		}
	}

	r := e.must(e.do("admin", "GET", adminUsersURL+"?sort=name", nil), 200)
	if r.Body["totalItems"] != float64(5) {
		t.Fatalf("total: %v", r.Body)
	}
	row := r.items()[1] // admin, author, author2, editor, reader
	want := map[string]any{"id": e.users["author"].Id, "name": "author", "email": "author@test.mx", "role": "author",
		"suspended": false, "deleted": false, "verified": true, "recipes": float64(2), "memories": float64(1)}
	for k, v := range want {
		if row[k] != v {
			t.Fatalf("%s = %v, want %v (%v)", k, row[k], v, row)
		}
	}
	if row["created"] == "" || row["avatar"] == nil {
		t.Fatalf("row: %v", row)
	}
	cases := map[string][]string{
		"?sort=name&status=suspended":  {sus.Id},
		"?sort=name&status=deleted":    {del.Id},
		"?sort=name&status=active":     {e.users["admin"].Id, e.users["author"].Id, e.users["editor"].Id},
		"?sort=name&role=author":       {e.users["author"].Id, del.Id},
		"?sort=-name&q=edit":           {e.users["editor"].Id},
		"?sort=name&q=reader@test":     {sus.Id}, // by email
		"?sort=-name&perPage=2&page=2": {e.users["author2"].Id, e.users["author"].Id},
	}
	for q, want := range cases {
		if got := ids(e.must(e.do("admin", "GET", adminUsersURL+q, nil), 200)); !slices.Equal(got, want) {
			t.Errorf("%s: %v, want %v", q, got, want)
		}
	}
	e.must(e.do("admin", "GET", adminUsersURL+"?status=gone", nil), 400)
	e.must(e.do("admin", "GET", adminUsersURL+"?sort=role", nil), 400)
}

func login(e *env, who string) res {
	return e.do("", "POST", "/api/collections/users/auth-with-password", map[string]any{"identity": who + "@test.mx", "password": "secreto123"})
}

func TestSuspendedUser(t *testing.T) {
	e := newEnv(t)
	pub := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	e.must(login(e, "author"), 200)
	e.must(e.do("author", "POST", "/api/collections/users/auth-refresh", nil), 200)
	userURL := "/api/collections/users/records/" + e.users["author"].Id

	// only an admin suspends: the person, an editor or another user can't (nor unsuspend)
	e.must(e.do("author", "PATCH", userURL, map[string]any{"suspended": true}), 403)
	e.must(e.do("editor", "PATCH", userURL, map[string]any{"suspended": true}), 404) // users.updateRule: self or admin
	if e.reload(e.users["author"]).GetBool("suspended") {
		t.Fatal("suspended by a non-admin")
	}
	// hidden like role: other people don't see it, the admin does
	if r := e.must(e.do("reader", "GET", userURL, nil), 200); r.Body["suspended"] != nil {
		t.Fatalf("suspended shown to others: %v", r.Raw)
	}

	r := e.must(e.do("admin", "POST", adminUsersURL+"/batch", map[string]any{"ids": []string{e.users["author"].Id}, "action": "suspend"}), 200)
	if len(r.Body["ok"].([]any)) != 1 {
		t.Fatalf("suspend: %v", r.Raw)
	}
	if r := e.must(e.do("admin", "GET", userURL, nil), 200); r.Body["suspended"] != true {
		t.Fatalf("admin view: %v", r.Raw)
	}
	e.must(login(e, "author"), 403)
	e.must(e.do("author", "POST", "/api/collections/users/auth-refresh", nil), 401)
	if r := e.do("author", "GET", userURL, nil); r.Status == 200 && r.Body["email"] != nil {
		t.Fatalf("the old token still identifies the person: %v", r.Raw)
	}
	e.must(e.do("author", "POST", recipesURL, map[string]any{"title": "Nueva", "author": e.users["author"].Id}), 400)
	e.must(e.do("", "GET", recipesURL+"/"+pub.Id, nil), 200)
	e.must(e.do("", "GET", "/api/sobremesa/profiles/"+e.users["author"].Id, nil), 200)

	// unsuspending with the collection API (admin PATCH) gives the access back
	e.must(e.do("admin", "PATCH", userURL, map[string]any{"suspended": false}), 200)
	e.tok["author"] = e.must(login(e, "author"), 200).str("token") // the old session stays closed
	e.must(e.do("author", "POST", "/api/collections/users/auth-refresh", nil), 200)
	e.must(e.do("author", "PATCH", userURL, map[string]any{"suspended": false}), 200) // unchanged: allowed
}

// Only right credentials reveal the suspension (PRD-25); anything else answers as for any failed login.
func TestSuspendedLoginMessage(t *testing.T) {
	e := newEnv(t)
	attempt := func(identity, password string) res {
		return e.do("", "POST", "/api/collections/users/auth-with-password", map[string]any{"identity": identity, "password": password})
	}
	const want = `{"data":{"account":{"code":"account_suspended","message":"Tu cuenta está suspendida."}},"message":"Tu cuenta está suspendida.","status":403}`
	for _, who := range []string{"author", "editor"} {
		u := e.reload(e.users[who])
		u.Set("suspended", true)
		if err := e.app.Save(u); err != nil {
			t.Fatal(err)
		}
	}
	del := e.reload(e.users["editor"])
	del.Set("deleted", true)
	if err := e.app.Save(del); err != nil {
		t.Fatal(err)
	}

	if r := e.must(attempt("author@test.mx", "secreto123"), 403); strings.TrimSpace(r.Raw) != want {
		t.Fatalf("suspended, right password: %s", r.Raw)
	}
	generic := e.must(attempt("author@test.mx", "otra-cosa"), 400)
	if generic.str("message") != "Failed to authenticate." {
		t.Fatalf("suspended, wrong password: %s", generic.Raw)
	}
	if r := e.must(attempt("nadie@test.mx", "secreto123"), 400); r.Raw != generic.Raw {
		t.Fatalf("unknown identity: %s", r.Raw)
	}
	// cancelled (even if suspended too): PocketBase's own authRule answer, nothing about the suspension
	if r := e.must(attempt("editor@test.mx", "secreto123"), 403); strings.Contains(r.Raw, "suspend") {
		t.Fatalf("cancelled: %s", r.Raw)
	}
	e.must(attempt("reader@test.mx", "secreto123"), 200)

	// OAuth2: the provider already checked the person, so an existing suspended account is told; a new one goes on
	users, _ := e.app.FindCollectionByNameOrId("users")
	oauth := func(isNew bool, u *core.Record) (reached bool, err error) {
		ev := &core.RecordAuthWithOAuth2RequestEvent{RequestEvent: &core.RequestEvent{App: e.app}, IsNewRecord: isNew, Record: u}
		ev.Collection = users
		err = e.app.OnRecordAuthWithOAuth2Request().Trigger(ev, func(*core.RecordAuthWithOAuth2RequestEvent) error {
			reached = true
			return nil
		})
		return reached, err
	}
	reached, err := oauth(false, e.reload(e.users["author"]))
	if apiErr, ok := err.(*router.ApiError); reached || !ok || apiErr.Status != 403 || apiErr.Message != "Tu cuenta está suspendida." ||
		apiErr.Data["account"].(map[string]any)["code"] != "account_suspended" {
		t.Fatalf("oauth2, suspended: reached=%v err=%v", reached, err)
	}
	for name, c := range map[string]struct {
		isNew bool
		u     *core.Record
	}{"active": {false, e.reload(e.users["reader"])}, "cancelled": {false, e.reload(e.users["editor"])}, "new": {true, nil}} {
		if reached, err := oauth(c.isNew, c.u); !reached || err != nil {
			t.Fatalf("oauth2, %s: reached=%v err=%v", name, reached, err)
		}
	}
}

// A wrong password costs a suspended account the same single bcrypt check as an active one; a second check (an
// extra ValidatePassword in the hook) would double the time and tell that the account exists and is suspended.
// Fastest of several interleaved attempts: noise only adds time, so the minimum is stable.
func TestSuspendedWrongPasswordTiming(t *testing.T) {
	e := newEnv(t)
	u := e.reload(e.users["author"])
	u.Set("suspended", true)
	if err := e.app.Save(u); err != nil {
		t.Fatal(err)
	}
	fastest := map[string]time.Duration{}
	for range 7 {
		for _, who := range []string{"author", "reader"} {
			start := time.Now()
			e.must(e.do("", "POST", "/api/collections/users/auth-with-password", map[string]any{"identity": who + "@test.mx", "password": "otra-cosa"}), 400)
			if d := time.Since(start); fastest[who] == 0 || d < fastest[who] {
				fastest[who] = d
			}
		}
	}
	if fastest["author"] > fastest["reader"]*3/2 {
		t.Fatalf("suspended %v vs active %v: the password is checked more than once", fastest["author"], fastest["reader"])
	}
}

func TestAdminSelfProtection(t *testing.T) {
	e := newEnv(t)
	me := e.users["admin"].Id
	userURL := "/api/collections/users/records/" + me
	e.must(e.do("admin", "PATCH", userURL, map[string]any{"suspended": true}), 400)
	e.must(e.do("admin", "PATCH", userURL, map[string]any{"role": "editor"}), 400)

	url := adminUsersURL + "/batch"
	r := e.must(e.do("admin", "POST", url, map[string]any{"ids": []string{me, e.users["reader"].Id}, "action": "suspend"}), 200)
	if ok := r.Body["ok"].([]any); len(ok) != 1 || ok[0] != e.users["reader"].Id {
		t.Fatalf("suspend: %v", r.Raw)
	}
	if f := r.Body["failed"].([]any)[0].(map[string]any); f["id"] != me || f["error"] != "No puedes suspender tu propia cuenta." {
		t.Fatalf("failed: %v", f)
	}
	r = e.must(e.do("admin", "POST", url, map[string]any{"ids": []string{me, e.users["reader"].Id}, "action": "role", "value": "editor"}), 200)
	if f := r.Body["failed"].([]any)[0].(map[string]any); f["id"] != me || f["error"] != "No puedes quitarte el rol de admin." {
		t.Fatalf("failed: %v", f)
	}
	if u := e.reload(e.users["admin"]); u.GetBool("suspended") || u.GetString("role") != "admin" {
		t.Fatal("the admin locked themselves out")
	}
	if u := e.reload(e.users["reader"]); !u.GetBool("suspended") || u.GetString("role") != "editor" {
		t.Fatalf("reader: %v", u)
	}
	e.must(e.do("admin", "POST", url, map[string]any{"ids": []string{e.users["reader"].Id}, "action": "unsuspend"}), 200)
	if e.reload(e.users["reader"]).GetBool("suspended") {
		t.Fatal("not unsuspended")
	}
	e.must(e.do("admin", "POST", url, map[string]any{"ids": []string{me}, "action": "role", "value": "admin"}), 200) // unchanged: allowed
	for _, bad := range []map[string]any{
		{"ids": []string{me}, "action": "role", "value": "root"},
		{"ids": []string{me}, "action": "delete"},
	} {
		e.must(e.do("admin", "POST", url, bad), 400)
	}
	// the guard is only for oneself: another admin may take this admin's role away
	e.must(e.do("admin", "POST", url, map[string]any{"ids": []string{e.users["editor"].Id}, "action": "role", "value": "admin"}), 200)
	r = e.must(e.do("editor", "POST", url, map[string]any{"ids": []string{me}, "action": "role", "value": "editor"}), 200)
	if ok := r.Body["ok"].([]any); len(ok) != 1 || e.reload(e.users["admin"]).GetString("role") != "editor" {
		t.Fatalf("another admin: %v", r.Raw)
	}
}

func TestAdminListEdges(t *testing.T) {
	e := newEnv(t)
	literal := e.recipe("author", map[string]any{"title": "Machacado 100%_x", "status": "published"})
	e.recipe("author", map[string]any{"title": "Machacado 1000 xx", "status": "published"}) // matches 100%_x if % and _ were wildcards
	orphan := e.recipe("author2", map[string]any{"title": "Huérfana", "status": "published"})
	if _, err := e.app.DB().Update("recipes", dbx.Params{"author": "gone"}, dbx.HashExp{"id": orphan.Id}).Execute(); err != nil {
		t.Fatal(err)
	}
	for _, q := range []string{"100%25_x", "100%25", "_x"} {
		if got := ids(e.must(e.do("admin", "GET", adminRecipesURL+"?q="+q, nil), 200)); !slices.Equal(got, []string{literal.Id}) {
			t.Errorf("q=%s: %v", q, got)
		}
	}
	for _, it := range e.must(e.do("admin", "GET", adminRecipesURL, nil), 200).items() {
		if it["id"] == orphan.Id && it["author"] != nil {
			t.Fatalf("author of a deleted person: %v", it["author"])
		}
	}
	u := e.users["author2"]
	u.Set("name", "Ana_100%")
	if err := e.app.Save(u); err != nil {
		t.Fatal(err)
	}
	if got := ids(e.must(e.do("admin", "GET", adminUsersURL+"?q=a_1", nil), 200)); !slices.Equal(got, []string{u.Id}) {
		t.Errorf("users q: %v", got)
	}

	for i := 0; i < 101; i++ {
		e.recipe("reader", map[string]any{"title": "Relleno", "status": "published"})
	}
	r := e.must(e.do("admin", "GET", adminRecipesURL+"?perPage=500", nil), 200)
	if r.Body["perPage"] != float64(100) || len(r.items()) != 100 {
		t.Fatalf("perPage cap: %v, %d items", r.Body["perPage"], len(r.items()))
	}
	for _, p := range []string{"0", "-3"} {
		r := e.must(e.do("admin", "GET", adminRecipesURL+"?sort=title&perPage=1&page="+p, nil), 200)
		if r.Body["page"] != float64(1) || len(r.items()) != 1 || r.items()[0]["title"] != "Huérfana" {
			t.Fatalf("page=%s: %v", p, r.Raw)
		}
	}

	url := adminRecipesURL + "/batch"
	many := make([]string, 101)
	for i := range many {
		many[i] = strings.Repeat("x", 14) + string(rune('a'+i%26)) + string(rune('a'+i/26))
	}
	e.must(e.do("admin", "POST", url, map[string]any{"ids": many, "action": "status", "value": "draft"}), 400)
	e.must(e.do("admin", "POST", adminUsersURL+"/batch", map[string]any{"ids": many, "action": "suspend"}), 400)
	e.must(e.do("admin", "POST", url, map[string]any{"ids": []string{literal.Id, ""}, "action": "status", "value": "draft"}), 400)
	r = e.must(e.do("admin", "POST", url, map[string]any{"ids": []string{literal.Id, literal.Id, "nope", "nope"}, "action": "status", "value": "archived"}), 200)
	if ok, failed := r.Body["ok"].([]any), r.Body["failed"].([]any); len(ok) != 1 || len(failed) != 1 {
		t.Fatalf("repeated ids count once: %v", r.Raw)
	}
}

func TestSuspendClosesRealtime(t *testing.T) {
	e := newEnv(t)
	client := subscriptions.NewDefaultClient()
	client.Set(apis.RealtimeClientAuthKey, e.users["author"])
	e.app.SubscriptionsBroker().Register(client)
	other := subscriptions.NewDefaultClient()
	other.Set(apis.RealtimeClientAuthKey, e.users["reader"])
	e.app.SubscriptionsBroker().Register(other)

	e.must(e.do("admin", "POST", adminUsersURL+"/batch", map[string]any{"ids": []string{e.users["author"].Id}, "action": "suspend"}), 200)
	if client.Get(apis.RealtimeClientAuthKey) != nil {
		t.Fatal("the open realtime connection kept the suspended session")
	}
	if other.Get(apis.RealtimeClientAuthKey) == nil {
		t.Fatal("someone else's realtime session was dropped")
	}
}
