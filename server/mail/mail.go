// Package mail renders Sobremesa's emails (PRD-20): each content block (templates/<mail>.html) is written once and
// dressed with any of the three brand layouts (templates/layout_<template>.html), plus a plain-text version.
// Sending, hooks and crons live in the server package (../mail.go).
package mail

import (
	"bytes"
	"embed"
	"fmt"
	"html"
	"html/template"
	"regexp"
	"slices"
	"strings"
	"unicode"
	"unicode/utf8"
)

// Templates are the layouts an admin may pick (mail_settings.template); the first one is the default.
var Templates = []string{"cenefa", "mosaico", "carta"}

// Mails are the content blocks. verify, reset_password and auth_alert (a login from a new device) are PocketBase's
// own emails, restyled by hooks.
var Mails = []string{"verify", "welcome", "likes", "follow_up", "reset_password", "delete_account", "auth_alert"}

// notifications are the mails a person may turn off: only they carry the unsubscribe link.
var notifications = []string{"likes", "follow_up"}

// Data is what a mail shows. URLs are absolute.
type Data struct {
	Name        string // the recipient's name ("" = a greeting without name)
	AppURL      string // the web (PUBLIC_APP_URL), without trailing slash; also the base of the images
	Contact     string // MAIL_CONTACT
	Action      string // the button of verify, reset_password, likes, delete_account and auth_alert
	Info        string // auth_alert: date, IP and browser of the new login, as PocketBase gives them
	Unsubscribe string // the link that turns notifications off; only likes and follow_up show it
	Likes       []Like
	MoreLikes   int  // hearts beyond the listed ones ("y N más")
	ManyRecipes bool // the hearts are on more than one recipe: "Ver tus recetas"
	Recipes     []Recipe
}

// Like is one line of the hearts digest: Who is the person's name or "Invitadx".
type Like struct{ Who, Recipe, URL string }

// Recipe is one card of the weekly follow-up.
type Recipe struct{ Title, URL, Image string }

// Asset is an email-safe image (PNG/JPG) of the web: PUBLIC_APP_URL/correo/<name>.
func (d Data) Asset(name string) string { return d.AppURL + "/correo/" + name }

// Link is a page of the web.
func (d Data) Link(path string) string { return d.AppURL + path }

// Message is a rendered mail.
type Message struct{ Subject, HTML, Text string }

type button struct{ URL, Label string }

//go:embed templates
var files embed.FS

var funcs = template.FuncMap{
	"button": func(url, label string) button { return button{url, label} },
	// initial and rest split a paragraph for a drop cap; no drop cap when it starts with punctuation ("¡Hola!").
	"initial": func(s string) string {
		r, _ := utf8.DecodeRuneInString(s)
		if !unicode.IsLetter(r) {
			return ""
		}
		return string(r)
	},
	"rest": func(s string) string {
		_, n := utf8.DecodeRuneInString(s)
		return s[n:]
	},
}

// sets[layout][mail]: components + layout + content block, parsed once. "text" is the plain-text layout.
var sets = func() map[string]map[string]*template.Template {
	out := map[string]map[string]*template.Template{}
	for _, layout := range append(slices.Clone(Templates), "text") {
		out[layout] = map[string]*template.Template{}
		for _, m := range Mails {
			out[layout][m] = template.Must(template.New("").Funcs(funcs).ParseFS(files,
				"templates/components.html", "templates/layout_"+layout+".html", "templates/"+m+".html"))
		}
	}
	return out
}()

// Valid reports whether template and mail name a layout and a content block.
func Valid(tpl, mail string) bool {
	return slices.Contains(Templates, tpl) && slices.Contains(Mails, mail)
}

// Render dresses a mail with a layout: subject, HTML and plain text.
func Render(tpl, mail string, d Data) (Message, error) {
	if !Valid(tpl, mail) {
		return Message{}, fmt.Errorf("mail: unknown template %q or mail %q", tpl, mail)
	}
	if !slices.Contains(notifications, mail) {
		d.Unsubscribe = "" // transactional: always sent, nothing to unsubscribe from
	}
	var page, text, subject bytes.Buffer
	if err := sets[tpl][mail].ExecuteTemplate(&page, "layout", d); err != nil {
		return Message{}, err
	}
	t := sets["text"][mail]
	if err := t.ExecuteTemplate(&text, "layout", d); err != nil {
		return Message{}, err
	}
	if err := t.ExecuteTemplate(&subject, "subject", d); err != nil {
		return Message{}, err
	}
	return Message{Subject: strings.TrimSpace(html.UnescapeString(subject.String())), HTML: page.String(), Text: toText(text.String())}, nil
}

var (
	spaces   = regexp.MustCompile(`\s+`)
	blockEnd = regexp.MustCompile(`(?i)</(p|h1|tr|table)>|<br\s*/?>`)
	anchor   = regexp.MustCompile(`(?is)<a\s[^>]*href="([^"]*)"[^>]*>(.*?)</a>`)
	tag      = regexp.MustCompile(`<[^>]+>`)
	blank    = regexp.MustCompile(`\n{3,}`)
)

// toText turns the text layout's markup into plain text: links become "label (url)", blocks become lines.
func toText(markup string) string {
	s := spaces.ReplaceAllString(markup, " ")
	s = blockEnd.ReplaceAllString(s, "\n\n")
	s = anchor.ReplaceAllStringFunc(s, func(a string) string {
		m := anchor.FindStringSubmatch(a)
		label := strings.TrimSpace(tag.ReplaceAllString(m[2], ""))
		switch {
		case label == "":
			return ""
		case html.UnescapeString(label) == html.UnescapeString(m[1]):
			return label
		}
		return label + " (" + m[1] + ")"
	})
	s = html.UnescapeString(tag.ReplaceAllString(s, ""))
	lines := strings.Split(s, "\n")
	for i, l := range lines {
		lines[i] = strings.TrimSpace(l)
	}
	return strings.TrimSpace(blank.ReplaceAllString(strings.Join(lines, "\n"), "\n\n")) + "\n"
}
