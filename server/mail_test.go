package main

import (
	"regexp"
	"strings"
	"testing"
	"time"

	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/hook"
	"github.com/pocketbase/pocketbase/tools/mailer"
)

// Emails (PRD-20): mail_settings, previews, PocketBase's mails restyled, verification and welcome, SMTP from env.

// mails returns the messages sent so far with this subject.
func (e *env) mails(subject string) []*mailer.Message {
	out := []*mailer.Message{}
	for _, m := range e.app.TestMailer.Messages() {
		if m.Subject == subject {
			out = append(out, m)
		}
	}
	return out
}

// waitMail waits for a mail PocketBase sends in the background (password reset).
func (e *env) waitMail(subject string) *mailer.Message {
	e.t.Helper()
	for range 100 {
		if list := e.mails(subject); len(list) > 0 {
			return list[0]
		}
		time.Sleep(20 * time.Millisecond)
	}
	e.t.Fatalf("no mail %q", subject)
	return nil
}

func (e *env) setTemplate(tpl string) {
	e.t.Helper()
	r, err := e.app.FindFirstRecordByFilter("mail_settings", "")
	if err != nil {
		e.t.Fatal(err)
	}
	r.Set("template", tpl)
	if err := e.app.Save(r); err != nil {
		e.t.Fatal(err)
	}
}

const (
	verifySubject  = "Confirma tu correo para sentarte a la mesa"
	welcomeSubject = "¡Bienvenidx a Sobremesa!"
)

func TestMailSettingsOnlyForAdmins(t *testing.T) {
	e := newEnv(t)
	const url = "/api/collections/mail_settings/records"
	for _, as := range []string{"", "reader", "author", "editor"} {
		if n := len(e.must(e.do(as, "GET", url, nil), 200).items()); n != 0 {
			t.Fatalf("%q sees %d mail_settings", as, n)
		}
	}
	items := e.must(e.do("admin", "GET", url, nil), 200).items()
	if len(items) != 1 || items[0]["template"] != "cenefa" {
		t.Fatalf("admin sees %v, want the one record with cenefa", items)
	}
	id := items[0]["id"].(string)
	e.must(e.do("editor", "PATCH", url+"/"+id, map[string]any{"template": "carta"}), 404)
	e.must(e.do("admin", "PATCH", url+"/"+id, map[string]any{"template": "otra"}), 400)
	e.must(e.do("admin", "PATCH", url+"/"+id, map[string]any{"template": "mosaico"}), 200)
	e.must(e.do("admin", "POST", url, map[string]any{"template": "carta"}), 403)
	e.must(e.do("admin", "DELETE", url+"/"+id, nil), 403)
	if got := activeTemplate(e.app); got != "mosaico" {
		t.Fatalf("active template = %q", got)
	}
}

func TestMailPreviewOnlyForAdmins(t *testing.T) {
	e := newEnv(t)
	const url = "/api/sobremesa/mail/preview/carta/welcome"
	e.must(e.do("", "GET", url, nil), 401)
	e.must(e.do("author", "GET", url, nil), 403)
	e.must(e.do("admin", "GET", "/api/sobremesa/mail/preview/otra/welcome", nil), 404)
	e.must(e.do("admin", "GET", "/api/sobremesa/mail/preview/carta/otro", nil), 404)
	r := e.must(e.do("admin", "GET", url, nil), 200)
	if !strings.Contains(r.Raw, "Querida/o admin:") || !strings.Contains(r.Raw, `lang="es"`) {
		t.Fatalf("preview is not the carta welcome: %s", r.Raw)
	}
	j := e.must(e.do("admin", "GET", "/api/sobremesa/mail/preview/cenefa/likes?format=json", nil), 200)
	if j.str("subject") != "¡admin, a alguien le ha encantado tu receta!" || !strings.Contains(j.str("html"), "cenefa.png") ||
		!strings.Contains(j.str("text"), "le ha gustado tu receta") {
		t.Fatalf("json preview: %s", j.Raw)
	}
}

func TestMailTestGoesToTheAdmin(t *testing.T) {
	e := newEnv(t)
	e.must(e.do("author", "POST", "/api/sobremesa/mail/test", map[string]any{}), 403)
	e.must(e.do("admin", "POST", "/api/sobremesa/mail/test", map[string]any{"mail": "nada"}), 400)
	r := e.must(e.do("admin", "POST", "/api/sobremesa/mail/test", map[string]any{"template": "mosaico", "mail": "follow_up"}), 200)
	if r.str("sent_to") != "admin@test.mx" {
		t.Fatal(r.Raw)
	}
	m := e.mails("¿Qué vamos a cocinar esta semana?")
	if len(m) != 1 || m[0].To[0].Address != "admin@test.mx" || !strings.Contains(m[0].HTML, "perfil-cabecera.jpg") {
		t.Fatalf("test mail: %+v", m)
	}
	// without template: the active one
	e.setTemplate("carta")
	e.must(e.do("admin", "POST", "/api/sobremesa/mail/test", map[string]any{}), 200)
	if w := e.mails(welcomeSubject); len(w) != 1 || !strings.Contains(w[0].HTML, "Querida/o admin:") {
		t.Fatal("test mail without template did not use the active one")
	}
}

func TestPasswordResetUsesActiveTemplateAndWebLink(t *testing.T) {
	e := newEnv(t)
	e.setTemplate("carta")
	e.must(e.do("", "POST", "/api/collections/users/request-password-reset", map[string]any{"email": "author@test.mx"}), 204)
	m := e.waitMail("¿Olvidaste tu contraseña?")
	if !strings.Contains(m.HTML, "Querida/o author:") || !strings.Contains(m.HTML, `href="http://web.test/restablecer?token=`) ||
		!strings.Contains(m.Text, "http://web.test/restablecer?token=") {
		t.Fatalf("reset mail is not the carta one with the web link:\n%s", m.HTML)
	}
	// the token in the link resets the password
	token := regexp.MustCompile(`restablecer\?token=([\w.-]+)`).FindStringSubmatch(m.Text)[1]
	e.must(e.do("", "POST", "/api/collections/users/confirm-password-reset",
		map[string]any{"token": token, "password": "nueva12345", "passwordConfirm": "nueva12345"}), 204)
	e.must(e.do("", "POST", "/api/collections/users/auth-with-password", map[string]any{"identity": "author@test.mx", "password": "nueva12345"}), 200)
}

// signup creates an account through the API (email and password) and returns it.
func (e *env) signup(email string) *core.Record {
	e.t.Helper()
	e.must(e.do("", "POST", "/api/collections/users/records", map[string]any{
		"email": email, "password": "secreto123", "passwordConfirm": "secreto123", "name": "Nueva",
	}), 200)
	u, err := e.app.FindAuthRecordByEmail("users", email)
	if err != nil {
		e.t.Fatal(err)
	}
	return u
}

func TestSignupAsksForVerificationOncePerMinute(t *testing.T) {
	e := newEnv(t)
	e.setTemplate("mosaico")
	u := e.signup("nueva@test.mx")
	if u.Verified() {
		t.Fatal("a new account starts verified")
	}
	sent := e.mails(verifySubject)
	if len(sent) != 1 || !strings.Contains(sent[0].HTML, `href="http://web.test/verificar?token=`) ||
		!strings.Contains(sent[0].HTML, "perfil-cabecera.jpg") || !strings.Contains(sent[0].Text, "¡Hola, Nueva!") {
		t.Fatalf("verification mail: %+v", sent)
	}
	resend := func() {
		e.must(e.do("", "POST", "/api/collections/users/request-verification", map[string]any{"email": "nueva@test.mx"}), 204)
	}
	resend()
	if n := len(e.mails(verifySubject)); n != 1 {
		t.Fatalf("resent within a minute: %d mails", n)
	}
	e.app.Store().Set("@sobremesaSlot:verify:"+u.Id, time.Now().Add(-61*time.Second))
	resend()
	if n := len(e.mails(verifySubject)); n != 2 {
		t.Fatalf("after a minute: %d mails, want 2", n)
	}
	// an unknown email answers the same
	e.must(e.do("", "POST", "/api/collections/users/request-verification", map[string]any{"email": "nadie@test.mx"}), 204)
}

func TestUnverifiedCannotCreateRecipesOrNotes(t *testing.T) {
	e := newEnv(t)
	u := e.signup("nueva@test.mx")
	tok, _ := u.NewAuthToken()
	e.tok["nueva"] = tok
	pub := e.recipe("author", map[string]any{"title": "Publicada", "status": "published"})
	recipe := map[string]any{"title": "Cabrito", "author": u.Id}
	note := map[string]any{"author": u.Id, "recipe": pub.Id, "kind": "story", "title": "Un recuerdo", "body": "La abuela."}
	e.must(e.do("nueva", "POST", "/api/collections/recipes/records", recipe), 400)
	e.must(e.do("nueva", "POST", "/api/collections/notes/records", note), 400)
	// it may still sign in and browse
	e.must(e.do("nueva", "GET", "/api/collections/recipes/records/"+pub.Id, nil), 200)

	vt, _ := u.NewVerificationToken()
	e.must(e.do("", "POST", "/api/collections/users/confirm-verification", map[string]any{"token": vt}), 204)
	e.must(e.do("nueva", "POST", "/api/collections/recipes/records", recipe), 200)
	e.must(e.do("nueva", "POST", "/api/collections/notes/records", note), 200)
}

func TestWelcomeOnceWhenVerified(t *testing.T) {
	e := newEnv(t)
	u := e.signup("nueva@test.mx")
	if n := len(e.mails(welcomeSubject)); n != 0 {
		t.Fatal("welcome before verifying")
	}
	confirm := func() {
		tok, _ := e.reload(u).NewVerificationToken()
		e.must(e.do("", "POST", "/api/collections/users/confirm-verification", map[string]any{"token": tok}), 204)
	}
	confirm()
	w := e.mails(welcomeSubject)
	if len(w) != 1 || w[0].To[0].Address != "nueva@test.mx" || !strings.Contains(w[0].HTML, "¡Nueva, bienvenidx!") ||
		!strings.Contains(w[0].HTML, `href="http://web.test/plataforma/recetas/new"`) || strings.Contains(w[0].HTML, "dejar de recibir") {
		t.Fatalf("welcome: %+v", w)
	}
	confirm()
	if n := len(e.mails(welcomeSubject)); n != 1 {
		t.Fatalf("confirming again sent %d welcomes", n)
	}
}

func TestWelcomeOnNewOAuthAccount(t *testing.T) {
	e := newEnv(t)
	users, _ := e.app.FindCollectionByNameOrId("users")
	auth := func(isNew bool, u *core.Record) {
		ev := &core.RecordAuthWithOAuth2RequestEvent{RequestEvent: &core.RequestEvent{App: e.app}, IsNewRecord: isNew}
		ev.Collection = users
		if err := e.app.OnRecordAuthWithOAuth2Request().Trigger(ev, func(ev *core.RecordAuthWithOAuth2RequestEvent) error {
			ev.Record = u
			return nil
		}); err != nil {
			t.Fatal(err)
		}
	}
	auth(false, e.users["author"]) // an existing account logging in
	if n := len(e.mails(welcomeSubject)); n != 0 {
		t.Fatal("welcome on an OAuth login")
	}
	auth(true, e.users["reader"])
	if w := e.mails(welcomeSubject); len(w) != 1 || w[0].To[0].Address != "reader@test.mx" {
		t.Fatalf("new OAuth account: %+v", w)
	}
}

func TestEmailNotificationsAreThePersonsChoice(t *testing.T) {
	e := newEnv(t)
	u := e.signup("nueva@test.mx")
	if !u.GetBool("email_notifications") {
		t.Fatal("new accounts start with notifications off")
	}
	url := "/api/collections/users/records/" + e.users["author"].Id
	if _, ok := e.must(e.do("", "GET", url, nil), 200).Body["email_notifications"]; ok {
		t.Fatal("anyone sees email_notifications")
	}
	e.must(e.do("admin", "PATCH", url, map[string]any{"email_notifications": false}), 403)
	r := e.must(e.do("author", "PATCH", url, map[string]any{"email_notifications": false}), 200)
	if v, ok := r.Body["email_notifications"]; !ok || v != false {
		t.Fatalf("the person does not see the change: %s", r.Raw)
	}
	if e.reload(e.users["author"]).GetBool("email_notifications") {
		t.Fatal("not saved")
	}
	e.must(e.do("author", "PATCH", url, map[string]any{"deleted": true}), 403)
}

func TestMailEnvConfiguresSMTP(t *testing.T) {
	e := newEnv(t)
	if err := applyMailEnv(e.app); err != nil || e.app.Settings().SMTP.Enabled {
		t.Fatalf("without SMTP_HOST: err %v, enabled %v", err, e.app.Settings().SMTP.Enabled)
	}
	for k, v := range map[string]string{"SMTP_HOST": "smtp.resend.com", "SMTP_PORT": "465", "SMTP_USER": "resend",
		"SMTP_PASSWORD": "re_prueba", "MAIL_SENDER_ADDRESS": "no-responder@test.mx", "MAIL_SENDER_NAME": "Sobremesa"} {
		t.Setenv(k, v)
	}
	if err := applyMailEnv(e.app); err != nil {
		t.Fatal(err)
	}
	s := e.app.Settings()
	if !s.SMTP.Enabled || s.SMTP.Host != "smtp.resend.com" || s.SMTP.Port != 465 || !s.SMTP.TLS || s.SMTP.Username != "resend" ||
		s.SMTP.Password != "re_prueba" || s.Meta.SenderAddress != "no-responder@test.mx" || s.Meta.SenderName != "Sobremesa" {
		t.Fatalf("settings: %+v %+v", s.SMTP, s.Meta)
	}
	t.Setenv("SMTP_PORT", "587")
	applyMailEnv(e.app)
	if e.app.Settings().SMTP.TLS {
		t.Fatal("587 is STARTTLS, not implicit TLS")
	}
}

func TestNoSMTPLogsInsteadOfSending(t *testing.T) {
	e := newEnv(t)
	// the test app swaps every mailer for its test mailer, so the guard runs on its own hook here
	h := &hook.Hook[*core.MailerEvent]{}
	h.BindFunc(logWithoutSMTP)
	send := func(m mailer.Mailer) (sent bool) {
		ev := &core.MailerEvent{App: e.app, Mailer: m, Message: &mailer.Message{Subject: "x"}}
		if err := h.Trigger(ev, func(*core.MailerEvent) error { sent = true; return nil }); err != nil {
			t.Fatal(err)
		}
		return sent
	}
	if send(&mailer.Sendmail{}) {
		t.Fatal("sent through sendmail without SMTP")
	}
	if !send(&mailer.SMTPClient{}) {
		t.Fatal("an SMTP mail was skipped")
	}
}

func TestAuthAlertUsesActiveTemplateInSpanish(t *testing.T) {
	e := newEnv(t)
	e.setTemplate("mosaico")
	login := func(ua string) {
		e.must(e.doWith("", map[string]string{"User-Agent": ua}, "POST", "/api/collections/users/auth-with-password",
			map[string]any{"identity": "author@test.mx", "password": "secreto123"}), 200)
	}
	login("Navegador <uno>")
	login("Navegador <dos>") // a new device: PocketBase sends the alert
	alerts := e.mails("Inicio de sesión nuevo en tu cuenta")
	if len(alerts) != 1 {
		t.Fatalf("%d alerts, want 1: %+v", len(alerts), e.app.TestMailer.Messages())
	}
	m := alerts[0]
	if !strings.Contains(m.HTML, "perfil-cabecera.jpg") || !strings.Contains(m.HTML, `href="http://web.test/recuperar"`) ||
		!strings.Contains(m.HTML, "Navegador &lt;dos&gt;") || strings.Contains(m.HTML, "&amp;lt;") ||
		!strings.Contains(m.Text, "Si no fuiste tú, cambia tu contraseña.") || !strings.Contains(m.Text, "Navegador <dos>") {
		t.Fatalf("auth alert:\n%s\n%s", m.HTML, m.Text)
	}
}

func TestOtherPocketBaseMailsStayOff(t *testing.T) {
	e := newEnv(t)
	users, _ := e.app.FindCollectionByNameOrId("users")
	if users.OTP.Enabled || users.MFA.Enabled {
		t.Fatal("OTP or MFA enabled: their PocketBase mails have no Sobremesa template")
	}
	e.must(e.do("author", "POST", "/api/collections/users/request-email-change", map[string]any{"newEmail": "otra@test.mx"}), 403)
	if n := e.app.TestMailer.TotalSend(); n != 0 {
		t.Fatalf("%d mails sent", n)
	}
}
