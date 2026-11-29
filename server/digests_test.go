package main

import (
	"bytes"
	"encoding/base64"
	"fmt"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/tools/filesystem"
	"github.com/pocketbase/pocketbase/tools/mailer"
	"github.com/pocketbase/pocketbase/tools/types"
)

// The daily hearts digest and the weekly follow-up (PRD-20, digests.go).

const likesSubject = "¡author, a alguien le ha encantado tu receta!"

func (e *env) likeAs(as, visitor, target string) {
	e.t.Helper()
	h := map[string]string{}
	if visitor != "" {
		h["X-Visitor"] = visitor
	}
	time.Sleep(2 * time.Millisecond) // likes.created and the digest's cutoff have millisecond precision
	e.must(e.doWith(as, h, "POST", "/api/sobremesa/like", map[string]any{"target": target, "liked": true}), 200)
	time.Sleep(2 * time.Millisecond)
}

func (e *env) set(user string, fields map[string]any) {
	e.t.Helper()
	u := e.reload(e.users[user])
	u.Load(fields)
	if err := e.app.Save(u); err != nil {
		e.t.Fatal(err)
	}
}

func TestLikesDigest(t *testing.T) {
	e := newEnv(t)
	r1 := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	r2 := e.recipe("author", map[string]any{"title": "Glorias", "status": "published"})
	other := e.recipe("author2", map[string]any{"title": "Tamales", "status": "published"})
	e.likeAs("reader", "", "recipes/"+r1.Id)
	e.likeAs("", "visitante-anonimo-1234", "recipes/"+r2.Id)
	e.likeAs("author", "", "recipes/"+r1.Id) // their own: doesn't count
	e.likeAs("author", "", "recipes/"+other.Id)
	e.set("author2", map[string]any{"email_notifications": false})

	sendLikesDigests(e.app, types.NowDateTime())
	sent := e.app.TestMailer.Messages()
	if len(sent) != 1 || sent[0].Subject != likesSubject || sent[0].To[0].Address != "author@test.mx" {
		t.Fatalf("digest: %d mails %+v (author2 turned notifications off)", len(sent), sent)
	}
	m := sent[0]
	for _, want := range []string{"¡A reader le ha gustado tu receta! Cabrito", "¡A Invitadx le ha gustado tu receta! Glorias",
		"Ver tus recetas: http://web.test/perfil/" + e.users["author"].Id + "/mis-recetas"} {
		if !strings.Contains(m.Text, want) {
			t.Errorf("digest lacks %q:\n%s", want, m.Text)
		}
	}
	if strings.Contains(m.Text, "¡A author le ha gustado") || strings.Count(m.Text, "le ha gustado tu receta") != 2 {
		t.Fatalf("own hearts counted:\n%s", m.Text)
	}
	if !strings.HasPrefix(m.Headers["List-Unsubscribe"], "<http://api.test/api/sobremesa/mail/unsubscribe?token=") ||
		m.Headers["List-Unsubscribe-Post"] != "List-Unsubscribe=One-Click" || !strings.Contains(m.Text, "dejar de recibir notificaciones") {
		t.Fatalf("notification mail without unsubscribe: %v", m.Headers)
	}

	// Already told: nothing new, no mail.
	e.app.TestMailer.Reset()
	sendLikesDigests(e.app, types.NowDateTime())
	if n := e.app.TestMailer.TotalSend(); n != 0 {
		t.Fatalf("hearts already told sent %d mails", n)
	}

	// A new heart: only it, and the button goes to that recipe.
	e.likeAs("editor", "", "recipes/"+r1.Id)
	sendLikesDigests(e.app, types.NowDateTime())
	m = e.app.TestMailer.Messages()[0]
	if e.app.TestMailer.TotalSend() != 1 || strings.Count(m.Text, "le ha gustado") != 1 ||
		!strings.Contains(m.Text, "¡A editor le ha gustado tu receta! Cabrito") || !strings.Contains(m.Text, "Ver tu receta: http://web.test/recetas/"+r1.GetString("slug")) {
		t.Fatalf("second digest:\n%s", m.Text)
	}

	// Notifications off, or an unverified email: no mail.
	for i, fields := range []map[string]any{{"email_notifications": false}, {"verified": false}} {
		e.app.TestMailer.Reset()
		e.set("author", map[string]any{"email_notifications": true, "verified": true})
		e.set("author", fields)
		e.likeAs("", fmt.Sprintf("visitante-anonimo-%04d", i), "recipes/"+r2.Id)
		sendLikesDigests(e.app, types.NowDateTime())
		if n := e.app.TestMailer.TotalSend(); n != 0 {
			t.Fatalf("%v: %d mails", fields, n)
		}
	}
}

func TestLikesDigestListsTenAndCountsTheRest(t *testing.T) {
	e := newEnv(t)
	r := e.recipe("author", map[string]any{"title": "Cabrito", "status": "published"})
	draft := e.recipe("author", map[string]any{"title": "Borrador"})
	for i := range 12 {
		created := types.NowDateTime().Add(time.Duration(i-20) * time.Second).String()
		if _, err := e.app.DB().Insert("likes", dbx.Params{"target": "recipes/" + r.Id, "liker": fmt.Sprintf("v:%02d", i),
			"day": "2026-11-28", "created": created}).Execute(); err != nil {
			t.Fatal(err)
		}
	}
	// a heart on a draft (unpublished since) and one from before this feature (no created) don't count
	e.app.DB().Insert("likes", dbx.Params{"target": "recipes/" + draft.Id, "liker": "v:x", "created": types.NowDateTime().String()}).Execute()
	e.app.DB().Insert("likes", dbx.Params{"target": "recipes/" + r.Id, "liker": "v:old"}).Execute()
	sendLikesDigests(e.app, types.NowDateTime())
	m := e.app.TestMailer.LastMessage()
	if n := strings.Count(m.Text, "¡A Invitadx le ha gustado tu receta! Cabrito"); n != 10 || !strings.Contains(m.Text, "y 2 más.") {
		t.Fatalf("%d hearts listed, want 10 and \"y 2 más\":\n%s", n, m.Text)
	}
	if strings.Contains(m.Text, "Borrador") {
		t.Fatal("a draft's heart was told")
	}
}

func TestFollowUp(t *testing.T) {
	e := newEnv(t)
	cover := func() *filesystem.File { f, _ := filesystem.NewFileFromBytes(photoJPEG(), "foto.jpg"); return f }
	day := func(d int) string { return fmt.Sprintf("2026-11-%02d 10:00:00.000Z", d) }
	e.recipe("author", map[string]any{"title": "Mía", "status": "published", "published_at": day(27), "cover": cover()})
	for i, title := range []string{"Vieja", "Tercera", "Segunda", "Primera"} {
		e.recipe("author2", map[string]any{"title": title, "status": "published", "published_at": day(20 + i), "cover": cover()})
	}
	e.recipe("author2", map[string]any{"title": "Sin foto", "status": "published", "published_at": day(26)})
	e.recipe("author2", map[string]any{"title": "Borrador", "cover": cover()})
	e.set("editor", map[string]any{"email_notifications": false})
	e.set("reader", map[string]any{"verified": false})

	sendFollowUps(e.app)
	byTo := map[string]*mailer.Message{}
	for _, m := range e.app.TestMailer.Messages() {
		byTo[m.To[0].Address] = m
	}
	if _, ok := byTo["editor@test.mx"]; ok {
		t.Fatal("follow-up to someone who turned notifications off")
	}
	if _, ok := byTo["reader@test.mx"]; ok {
		t.Fatal("follow-up to an unverified email")
	}
	m := byTo["author@test.mx"]
	if m == nil || m.Subject != "¿Qué vamos a cocinar esta semana?" {
		t.Fatalf("no follow-up for author: %v", byTo)
	}
	titles := pickedTitles(m.Text)
	if strings.Join(titles, ",") != "Primera,Segunda,Tercera" {
		t.Fatalf("author's picks = %v, want the 3 newest published with a photo, not their own", titles)
	}
	if !strings.Contains(m.HTML, `src="http://api.test/api/files/`) || !strings.Contains(m.HTML, "?thumb=600x400") ||
		!strings.Contains(m.Text, "Comparte un platillo: http://web.test/plataforma/recetas/new") || m.Headers["List-Unsubscribe"] == "" {
		t.Fatalf("follow-up content:\n%s", m.HTML)
	}
	if got := strings.Join(pickedTitles(byTo["author2@test.mx"].Text), ","); got != "Mía" {
		t.Fatalf("author2's picks = %v, want only the one not theirs", got)
	}
}

// pickedTitles: the recipe titles of a follow-up's plain text ("Title (http://web.test/recetas/…)").
func pickedTitles(text string) []string {
	out := []string{}
	for _, l := range strings.Split(text, "\n") {
		if i := strings.Index(l, " (http://web.test/recetas/"); i > 0 {
			out = append(out, l[:i])
		}
	}
	return out
}

// A WebP cover (cwebp, 80×50): Outlook doesn't show WebP.
const coverWebP = "UklGRkQAAABXRUJQVlA4IDgAAADQAwCdASpQADIAPrVaqU+nJSOiIagA4BaJaQAADHThw4cOHCxbugAA/u+I/iO158aQAAAm+jAAAA=="

// The follow-up's photos are the cover's 600x400 thumb, which PocketBase encodes as PNG when the original is WebP
// (and serves as image/png, although the URL keeps the .webp name). If that changes, the mail would carry WebP.
func TestFollowUpPhotoOfAWebPCoverIsPNG(t *testing.T) {
	e := newEnv(t)
	data, _ := base64.StdEncoding.DecodeString(coverWebP)
	f, _ := filesystem.NewFileFromBytes(data, "portada.webp")
	e.recipe("author2", map[string]any{"title": "Con WebP", "status": "published", "cover": f})
	picks := followUpRecipes(e.app, e.users["author"].Id)
	if len(picks) != 1 {
		t.Fatalf("picks: %v", picks)
	}
	rec := httptest.NewRecorder()
	e.mux.ServeHTTP(rec, httptest.NewRequest("GET", strings.TrimPrefix(picks[0].Image, "http://api.test"), nil))
	body := rec.Body.Bytes()
	if rec.Code != 200 || rec.Header().Get("Content-Type") != "image/png" || !bytes.HasPrefix(body, []byte("\x89PNG")) {
		t.Fatalf("thumb %s: %d %q, starts with %q", picks[0].Image, rec.Code, rec.Header().Get("Content-Type"), body[:min(8, len(body))])
	}
}
