package main

import (
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"
	"time"

	"github.com/pocketbase/pocketbase/core"
)

// Signed links: unsubscribe from notifications and cancel the account (PRD-20, account.go).

// redirect sends a GET without following the redirect and returns where it points.
func (e *env) redirect(url string) string {
	e.t.Helper()
	rec := httptest.NewRecorder()
	e.mux.ServeHTTP(rec, httptest.NewRequest("GET", url, nil))
	if rec.Code != 303 {
		e.t.Fatalf("GET %s: status %d, want 303: %s", url, rec.Code, rec.Body.String())
	}
	return rec.Header().Get("Location")
}

func (e *env) token(user, purpose string, ttl time.Duration) string {
	e.t.Helper()
	tok, err := newUserToken(e.reload(e.users[user]), purpose, ttl)
	if err != nil {
		e.t.Fatal(err)
	}
	return tok
}

func TestUnsubscribe(t *testing.T) {
	e := newEnv(t)
	const url = "/api/sobremesa/mail/unsubscribe?token="
	notified := func() bool { return e.reload(e.users["author"]).GetBool("email_notifications") }

	// altered, expired or meant for something else: rejected, nothing changes
	good := e.token("author", purposeUnsubscribe, time.Hour)
	for name, tok := range map[string]string{
		"altered": good[:len(good)-2] + "xx", "expired": e.token("author", purposeUnsubscribe, -time.Minute),
		"other purpose": e.token("author", purposeDelete, time.Hour), "empty": "",
	} {
		if got := e.redirect(url + tok); got != "http://web.test/correos/baja?estado=invalido" {
			t.Fatalf("%s: redirect %q", name, got)
		}
		e.must(e.do("", "POST", url+tok, nil), 400)
		if !notified() {
			t.Fatalf("%s token turned notifications off", name)
		}
	}

	if got := e.redirect(url + good); got != "http://web.test/correos/baja?estado=ok" || notified() {
		t.Fatalf("valid token: redirect %q, notifications %v", got, notified())
	}
	// reused: the link no longer works
	if got := e.redirect(url + good); got != "http://web.test/correos/baja?estado=invalido" {
		t.Fatalf("reused token: redirect %q", got)
	}

	// one-click (List-Unsubscribe-Post) and the web: POST, 204
	e.set("author", map[string]any{"email_notifications": true})
	e.must(e.do("", "POST", url+e.token("author", purposeUnsubscribe, time.Hour), nil), 204)
	if notified() {
		t.Fatal("POST did not turn notifications off")
	}
	e.set("author", map[string]any{"email_notifications": true})
	e.must(e.do("", "POST", "/api/sobremesa/mail/unsubscribe", map[string]any{"token": e.token("author", purposeUnsubscribe, time.Hour)}), 204)
	if notified() {
		t.Fatal("POST with the token in the body did not turn notifications off")
	}
}

var deleteLink = regexp.MustCompile(`http://web\.test/cuenta/baja\?token=([\w.%-]+)`)

func TestDeleteRequestMailsASignedLink(t *testing.T) {
	e := newEnv(t)
	const url = "/api/sobremesa/account/delete-request"
	e.must(e.do("", "POST", url, nil), 401)
	e.must(e.do("author", "POST", url, nil), 204)
	m := e.mails("¿Te vas?")
	if len(m) != 1 || m[0].To[0].Address != "author@test.mx" || !deleteLink.MatchString(m[0].Text) ||
		!strings.Contains(m[0].Text, "siempre estarán con nosotrxs") || strings.Contains(m[0].Text, "dejar de recibir") {
		t.Fatalf("delete mail: %+v", m)
	}
	e.must(e.do("author", "POST", url, nil), 429)
	if n := len(e.mails("¿Te vas?")); n != 1 {
		t.Fatalf("%d mails within a minute", n)
	}
}

func TestDeleteAccount(t *testing.T) {
	e := newEnv(t)
	me := e.users["author"]
	other := e.recipe("author2", map[string]any{"title": "Tamales", "status": "published"})
	pub := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	draft := e.recipe("author", map[string]any{"title": "Borrador"})
	review := e.recipe("author", map[string]any{"title": "En revisión", "status": "in_review"})
	note := e.note("author", map[string]any{"recipe": pub.Id, "kind": "story", "title": "Recuerdo", "body": "La abuela.",
		"status": "published", "signature": "La nieta de Doña Lupe"})
	draftNote := e.note("author", map[string]any{"recipe": pub.Id, "kind": "story", "title": "Borrador", "body": "x"})
	e.must(e.do("author", "POST", "/api/collections/bookmarks/records", map[string]any{"user": me.Id, "target": "recipes/" + other.Id}), 200)
	e.likeAs("author", "", "recipes/"+other.Id)
	e.set("author", map[string]any{"bio": "Cocinera de Linares"})

	e.must(e.do("author", "POST", "/api/sobremesa/account/delete-request", nil), 204)
	token := deleteLink.FindStringSubmatch(e.mails("¿Te vas?")[0].Text)[1]

	// altered or expired: rejected, the account stays
	for _, bad := range []string{token[:len(token)-2] + "xx", e.token("author", purposeDelete, -time.Minute),
		e.token("author", purposeUnsubscribe, time.Hour)} {
		e.must(e.do("", "POST", "/api/sobremesa/account/delete", map[string]any{"token": bad}), 400)
	}
	if e.reload(me).GetBool("deleted") {
		t.Fatal("a bad token deleted the account")
	}

	e.must(e.do("", "POST", "/api/sobremesa/account/delete", map[string]any{"token": token}), 204)
	// single use
	e.must(e.do("", "POST", "/api/sobremesa/account/delete", map[string]any{"token": token}), 400)

	// it can't log in, and the old session is over
	e.must(e.do("", "POST", "/api/collections/users/auth-with-password", map[string]any{"identity": "author@test.mx", "password": "secreto123"}), 400)
	u := e.reload(me)
	e.must(e.do("", "POST", "/api/collections/users/auth-with-password", map[string]any{"identity": u.Email(), "password": "secreto123"}), 400)
	e.must(e.do("author", "POST", "/api/collections/users/auth-refresh", nil), 401)
	if tok, _ := u.NewAuthToken(); tok != "" { // even a fresh token is refused by the authRule
		e.tok["gone"] = tok
		e.must(e.do("gone", "POST", "/api/collections/users/auth-refresh", nil), 403)
	}

	// no personal data in any API
	for _, as := range []string{"", "admin"} {
		r := e.must(e.do(as, "GET", "/api/collections/users/records/"+me.Id, nil), 200)
		if r.str("name") != "Invitadx" || r.str("bio") != "" || r.str("avatar") != "" || strings.Contains(r.Raw, "author@test.mx") ||
			r.Body["deleted"] != true {
			t.Fatalf("%q sees %s", as, r.Raw)
		}
		list := e.must(e.do(as, "GET", "/api/collections/users/records?perPage=100", nil), 200)
		if strings.Contains(list.Raw, "author@test.mx") || strings.Contains(list.Raw, "Cocinera de Linares") {
			t.Fatalf("%q lists personal data: %s", as, list.Raw)
		}
	}
	e.must(e.do("", "GET", "/api/sobremesa/profiles/"+me.Id, nil), 404)
	e.must(e.do("", "GET", "/api/sobremesa/profiles/"+me.Id+"/favorites", nil), 404)

	// published content stays, signed Invitadx; drafts and in review are gone
	r := e.must(e.do("", "GET", "/api/collections/recipes/records/"+pub.Id+"?expand=author", nil), 200)
	author, _ := r.Body["expand"].(map[string]any)["author"].(map[string]any)
	if author["name"] != "Invitadx" || author["deleted"] != true {
		t.Fatalf("published recipe author: %v", author)
	}
	n := e.must(e.do("", "GET", "/api/collections/notes/records/"+note.Id+"?expand=author", nil), 200)
	if n.str("signature") != "" || n.Body["expand"].(map[string]any)["author"].(map[string]any)["name"] != "Invitadx" {
		t.Fatalf("published note: %s", n.Raw)
	}
	// the memories list doesn't link the signature to the (404) profile
	mem := e.must(e.do("", "GET", "/api/sobremesa/memories?slug="+note.GetString("slug"), nil), 200).items()
	if len(mem) != 1 || mem[0]["author"] != "" || mem[0]["signature"] != "Invitadx" {
		t.Fatalf("memory of a cancelled account: %v", mem)
	}
	for _, gone := range []*core.Record{draft, review, draftNote} {
		if _, err := e.app.FindRecordById(gone.Collection().Name, gone.Id); err == nil {
			t.Fatalf("%s %q still exists", gone.Collection().Name, gone.GetString("title"))
		}
	}
	// bookmarks and hearts given are gone (and the heart no longer counts)
	if list, _ := e.app.FindAllRecords("bookmarks"); len(list) != 0 {
		t.Fatal("bookmarks left")
	}
	stats := e.must(e.do("", "GET", "/api/sobremesa/stats?targets=recipes/"+other.Id, nil), 200)
	if likes := stats.Body["recipes/"+other.Id].(map[string]any)["likes"]; likes != 0.0 {
		t.Fatalf("hearts given still count: %v", likes)
	}
	// and no more mails
	if !u.GetBool("deleted") || u.GetBool("email_notifications") || u.Verified() {
		t.Fatal("a cancelled account still gets notifications")
	}
}
