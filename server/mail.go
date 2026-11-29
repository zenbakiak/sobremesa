package main

import (
	"html"
	"net/http"
	netmail "net/mail"
	"net/url"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/labnl/sobremesa/server/mail"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/mails"
	"github.com/pocketbase/pocketbase/tools/mailer"
)

// Emails (PRD-20): every mail goes out with the layout an admin picked (mail_settings), PocketBase's verification
// and password reset ones included. Texts live in server/mail/templates.

func appURL() string {
	return strings.TrimSuffix(envStr("PUBLIC_APP_URL", "http://localhost:3001"), "/")
}
func apiURL() string {
	return strings.TrimSuffix(envStr("PUBLIC_PB_URL", "http://127.0.0.1:8090"), "/")
}
func contact() string { return envStr("MAIL_CONTACT", "hola@sobremesa.eat") }

// activeTemplate: mail_settings.template, or the first layout if the record is missing.
func activeTemplate(app core.App) string {
	if r, err := app.FindFirstRecordByFilter("mail_settings", ""); err == nil && mail.Valid(r.GetString("template"), "welcome") {
		return r.GetString("template")
	}
	return mail.Templates[0]
}

func userData(u *core.Record) mail.Data {
	return mail.Data{Name: u.GetString("name"), AppURL: appURL(), Contact: contact()}
}

// sendMail renders a mail with the active layout (or tpl, if given) and sends it to u.
func sendMail(app core.App, u *core.Record, tpl, key string, d mail.Data, headers map[string]string) error {
	if tpl == "" {
		tpl = activeTemplate(app)
	}
	msg, err := mail.Render(tpl, key, d)
	if err != nil {
		return err
	}
	return app.NewMailClient().Send(&mailer.Message{
		From:    netmail.Address{Name: app.Settings().Meta.SenderName, Address: app.Settings().Meta.SenderAddress},
		To:      []netmail.Address{{Address: u.Email()}},
		Subject: msg.Subject, HTML: msg.HTML, Text: msg.Text, Headers: headers,
	})
}

// sendNotification sends a notification mail (likes, follow_up): with the unsubscribe link and List-Unsubscribe.
func sendNotification(app core.App, u *core.Record, key string, d mail.Data) error {
	token, err := newUserToken(u, purposeUnsubscribe, unsubscribeTTL)
	if err != nil {
		return err
	}
	link := apiURL() + "/api/sobremesa/mail/unsubscribe?token=" + url.QueryEscape(token)
	d.Unsubscribe = link
	return sendMail(app, u, "", key, d, map[string]string{
		"List-Unsubscribe":      "<" + link + ">",
		"List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
	})
}

// sendWelcome is transactional: it goes out whatever email_notifications says. A failure is logged.
func sendWelcome(app core.App, u *core.Record) {
	if err := sendMail(app, u, "", "welcome", userData(u), nil); err != nil {
		app.Logger().Error("welcome mail not sent", "user", u.Id, "error", err)
	}
}

var slotsMu sync.Mutex

// claimSlot allows one action per key every `every` (in memory: a restart forgets it).
func claimSlot(app core.App, key string, every time.Duration) bool {
	slotsMu.Lock()
	defer slotsMu.Unlock()
	k := "@sobremesaSlot:" + key
	if last, ok := app.Store().Get(k).(time.Time); ok && time.Since(last) < every {
		return false
	}
	app.Store().Set(k, time.Now())
	return true
}

// sendVerification asks PocketBase for the verification mail (restyled below), at most once a minute per account.
func sendVerification(app core.App, u *core.Record) {
	if !claimSlot(app, "verify:"+u.Id, time.Minute) {
		return
	}
	if err := mails.SendRecordVerification(app, u); err != nil {
		app.Logger().Error("verification mail not sent", "user", u.Id, "error", err)
	}
}

// applyMailEnv sets PocketBase's SMTP and sender from the environment, when SMTP_HOST is set. Production uses Resend
// (smtp.resend.com, 465, user "resend", password = API key); port 465 is implicit TLS.
func applyMailEnv(app core.App) error {
	host := os.Getenv("SMTP_HOST")
	if host == "" {
		return nil
	}
	port, err := strconv.Atoi(envStr("SMTP_PORT", "465"))
	if err != nil {
		return err
	}
	settings := app.Settings()
	settings.SMTP.Enabled, settings.SMTP.Host, settings.SMTP.Port = true, host, port
	settings.SMTP.Username, settings.SMTP.Password = os.Getenv("SMTP_USER"), os.Getenv("SMTP_PASSWORD")
	settings.SMTP.TLS = port == 465
	if v := os.Getenv("MAIL_SENDER_ADDRESS"); v != "" {
		settings.Meta.SenderAddress = v
	}
	if v := os.Getenv("MAIL_SENDER_NAME"); v != "" {
		settings.Meta.SenderName = v
	}
	return app.Save(settings)
}

// logWithoutSMTP: without SMTP PocketBase falls back to sendmail, which in development fails or vanishes; the mail
// is logged instead (with its text, so the links can be followed).
func logWithoutSMTP(e *core.MailerEvent) error {
	if _, ok := e.Mailer.(*mailer.Sendmail); ok {
		e.App.Logger().Info("mail not sent (no SMTP configured)", "to", e.Message.To, "subject", e.Message.Subject, "text", e.Message.Text)
		return nil
	}
	return e.Next()
}

func registerMailHooks(app core.App) {
	app.OnMailerSend().BindFunc(logWithoutSMTP)

	// PocketBase's own mails, with the active layout and links to the web.
	restyle := func(key, path string) func(e *core.MailerRecordEvent) error {
		return func(e *core.MailerRecordEvent) error {
			d := userData(e.Record)
			d.Action = appURL() + path
			if token, ok := e.Meta["token"].(string); ok {
				d.Action += url.QueryEscape(token)
			}
			if info, ok := e.Meta["info"].(string); ok {
				d.Info = html.UnescapeString(info) // PocketBase escapes it for its own template; ours escapes again
			}
			msg, err := mail.Render(activeTemplate(e.App), key, d)
			if err != nil {
				return err
			}
			e.Message.Subject, e.Message.HTML, e.Message.Text = msg.Subject, msg.HTML, msg.Text
			return e.Next()
		}
	}
	app.OnMailerRecordVerificationSend("users").BindFunc(restyle("verify", "/verificar?token="))
	app.OnMailerRecordPasswordResetSend("users").BindFunc(restyle("reset_password", "/restablecer?token="))
	app.OnMailerRecordAuthAlertSend("users").BindFunc(restyle("auth_alert", "/recuperar"))
	// PocketBase's other mails stay off so none goes out unstyled and in English: OTP and MFA are disabled in the
	// users collection (its defaults; mail_test.go checks them) and changing the email, which the web doesn't offer,
	// is refused.
	app.OnRecordRequestEmailChangeRequest("users").BindFunc(func(e *core.RecordRequestEmailChangeRequestEvent) error {
		return e.ForbiddenError("El cambio de correo no está disponible; escríbenos a "+contact()+".", nil)
	})

	// Signing up with email and password asks for the verification (OAuth accounts come verified and get the welcome).
	app.OnRecordCreateRequest("users").BindFunc(func(e *core.RecordRequestEvent) error {
		if err := e.Next(); err != nil {
			return err
		}
		info, err := e.RequestInfo()
		if err == nil && info.Context != core.RequestInfoContextOAuth2 && !e.Record.Verified() {
			sendVerification(e.App, e.Record)
		}
		return nil
	})
	// Resending: once a minute per account. Always 204, like PocketBase, so it doesn't tell whether the email exists.
	app.OnRecordRequestVerificationRequest("users").BindFunc(func(e *core.RecordRequestVerificationRequestEvent) error {
		if e.Record.Verified() {
			return e.Next()
		}
		sendVerification(e.App, e.Record)
		return e.NoContent(http.StatusNoContent)
	})
	// The welcome: when the email is verified (once: confirming again changes nothing) or with a new OAuth account.
	app.OnRecordConfirmVerificationRequest("users").BindFunc(func(e *core.RecordConfirmVerificationRequestEvent) error {
		was := e.Record.Verified()
		if err := e.Next(); err != nil {
			return err
		}
		if !was {
			sendWelcome(e.App, e.Record)
		}
		return nil
	})
	app.OnRecordAuthWithOAuth2Request("users").BindFunc(func(e *core.RecordAuthWithOAuth2RequestEvent) error {
		isNew := e.IsNewRecord
		if err := e.Next(); err != nil {
			return err
		}
		if isNew && e.Record != nil {
			sendWelcome(e.App, e.Record)
		}
		return nil
	})
}

// isAdmin: a web admin or a superuser.
func isAdmin(e *core.RequestEvent) bool {
	return e.HasSuperuserAuth() || (e.Auth != nil && e.Auth.Collection().Name == "users" && e.Auth.GetString("role") == "admin")
}

// sampleData fills a mail for previews and tests: the admin's name and, when there are some, the latest recipes.
func sampleData(app core.App, name string) mail.Data {
	d := mail.Sample(appURL(), contact())
	d.Name = name
	if recipes := followUpRecipes(app, ""); len(recipes) > 0 {
		d.Recipes = recipes
	}
	return d
}

// GET /api/sobremesa/mail/preview/{template}/{mail}[?format=json] → the mail as text/html (for an iframe's srcdoc),
// or {subject, html, text}. Admins only; sample data.
func mailPreviewHandler(e *core.RequestEvent) error {
	if !isAdmin(e) {
		return e.ForbiddenError("Solo un admin ve los correos.", nil)
	}
	tpl, key := e.Request.PathValue("template"), e.Request.PathValue("mail")
	if !mail.Valid(tpl, key) {
		return e.NotFoundError("No existe esa plantilla o ese correo.", nil)
	}
	msg, err := mail.Render(tpl, key, sampleData(e.App, e.Auth.GetString("name")))
	if err != nil {
		return e.InternalServerError("", err)
	}
	if e.Request.URL.Query().Get("format") == "json" {
		return e.JSON(http.StatusOK, map[string]string{"subject": msg.Subject, "html": msg.HTML, "text": msg.Text})
	}
	return e.HTML(http.StatusOK, msg.HTML)
}

// POST /api/sobremesa/mail/test {template?, mail?} → 200 {sent_to}: sends the mail (default: welcome) with the layout
// (default: the active one) and sample data to the admin's own email.
func mailTestHandler(e *core.RequestEvent) error {
	if !isAdmin(e) {
		return e.ForbiddenError("Solo un admin envía pruebas.", nil)
	}
	var body struct {
		Template string `json:"template"`
		Mail     string `json:"mail"`
	}
	if err := e.BindBody(&body); err != nil {
		return e.BadRequestError("", err)
	}
	if body.Template == "" {
		body.Template = activeTemplate(e.App)
	}
	if body.Mail == "" {
		body.Mail = "welcome"
	}
	if !mail.Valid(body.Template, body.Mail) {
		return e.BadRequestError("No existe esa plantilla o ese correo.", nil)
	}
	if e.Auth.Email() == "" {
		return e.BadRequestError("Tu cuenta no tiene correo.", nil)
	}
	if err := sendMail(e.App, e.Auth, body.Template, body.Mail, sampleData(e.App, e.Auth.GetString("name")), nil); err != nil {
		return e.InternalServerError("No pudimos enviar la prueba.", err)
	}
	return e.JSON(http.StatusOK, map[string]string{"sent_to": e.Auth.Email()})
}

// GET|POST /api/sobremesa/mail/unsubscribe?token=… (no session): turns email_notifications off.
// GET (the link in the mail) redirects to the web: /correos/baja?estado=ok | invalido. POST (List-Unsubscribe-Post
// one-click, or the web) answers 204, or 400 if the token is altered, expired or already used.
func unsubscribeHandler(e *core.RequestEvent) error {
	token := e.Request.URL.Query().Get("token")
	if token == "" && e.Request.Method == http.MethodPost {
		var body struct {
			Token string `json:"token"`
		}
		e.BindBody(&body) // the one-click body is a form without token; a missing token fails below
		token = body.Token
	}
	u, err := userFromToken(e.App, token, purposeUnsubscribe)
	if err == nil {
		u.Set("email_notifications", false)
		if err := e.App.Save(u); err != nil {
			return e.InternalServerError("", err)
		}
	}
	if e.Request.Method == http.MethodGet {
		state := "ok"
		if err != nil {
			state = "invalido"
		}
		return e.Redirect(http.StatusSeeOther, appURL()+"/correos/baja?estado="+state)
	}
	if err != nil {
		return e.BadRequestError("El enlace no es válido, caducó o ya se usó.", nil)
	}
	return e.NoContent(http.StatusNoContent)
}
