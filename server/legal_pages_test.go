package main

import (
	"net/url"
	"slices"
	"strings"
	"testing"
)

const legalURL = "/api/collections/legal_pages/records"

func legalBySlug(slug string) string {
	return legalURL + "?filter=" + url.QueryEscape(`slug = "`+slug+`"`)
}

// Issue #91: the migration seeds both pages with a placeholder; anyone reads them, by list and by slug.
func TestLegalPagesSeedAndRead(t *testing.T) {
	e := newEnv(t)
	var got []string
	for _, p := range e.must(e.do("", "GET", legalURL+"?sort=slug", nil), 200).items() {
		got = append(got, p["slug"].(string)+"|"+p["title"].(string))
		if !strings.HasPrefix(p["body"].(string), "Este texto está por publicarse") || p["author"] != "" {
			t.Fatalf("seeded page: %v", p)
		}
	}
	if want := []string{"aviso-de-privacidad|Aviso de privacidad", "terminos-y-condiciones|Términos y condiciones"}; !slices.Equal(got, want) {
		t.Fatalf("seeded pages %v, want %v", got, want)
	}
	items := e.must(e.do("", "GET", legalBySlug("terminos-y-condiciones"), nil), 200).items()
	if len(items) != 1 || items[0]["title"] != "Términos y condiciones" {
		t.Fatalf("by slug: %v", items)
	}
	e.must(e.do("", "GET", legalURL+"/"+items[0]["id"].(string), nil), 200)
}

// Only admins write; the server sets the author; a slug is unique and URL-safe.
func TestLegalPagesWrite(t *testing.T) {
	e := newEnv(t)
	page := e.must(e.do("", "GET", legalBySlug("aviso-de-privacidad"), nil), 200).items()[0]
	one := legalURL + "/" + page["id"].(string)

	for _, as := range []string{"", "reader", "author", "editor"} {
		if r := e.do(as, "POST", legalURL, map[string]any{"slug": "cookies", "title": "Cookies"}); r.Status != 400 && r.Status != 403 {
			t.Fatalf("%q created a page: %d %s", as, r.Status, r.Raw)
		}
		if r := e.do(as, "PATCH", one, map[string]any{"body": "otro"}); r.Status != 404 && r.Status != 403 {
			t.Fatalf("%q edited a page: %d %s", as, r.Status, r.Raw)
		}
		if r := e.do(as, "DELETE", one, nil); r.Status != 404 && r.Status != 403 {
			t.Fatalf("%q deleted a page: %d %s", as, r.Status, r.Raw)
		}
	}
	if b := e.must(e.do("", "GET", one, nil), 200).str("body"); !strings.HasPrefix(b, "Este texto") {
		t.Fatalf("body changed by a non-admin: %q", b)
	}

	admin := e.users["admin"].Id
	body := "# Aviso\n\n" + strings.Repeat("a", 50000)
	if r := e.must(e.do("admin", "PATCH", one, map[string]any{"body": body}), 200); r.str("body") != body || r.str("author") != "" {
		t.Fatalf("admin edit: author %q, body len %d", r.str("author"), len(r.str("body")))
	}
	c := e.must(e.do("admin", "POST", legalURL, map[string]any{"slug": "cookies", "title": "Cookies", "author": e.users["author"].Id}), 200)
	if c.str("author") != admin {
		t.Fatalf("author %q, want the admin", c.str("author"))
	}
	// The author never changes after creation, even when an admin sends another one.
	cOne := legalURL + "/" + c.str("id")
	if r := e.must(e.do("admin", "PATCH", cOne, map[string]any{"author": e.users["author"].Id, "title": "Cookies 2"}), 200); r.str("author") != admin || r.str("title") != "Cookies 2" {
		t.Fatalf("edit changed the author: %s", r.Raw)
	}

	for _, bad := range []map[string]any{
		{"slug": "aviso-de-privacidad", "title": "Otra"}, // repeated
		{"slug": "Con Espacios", "title": "Otra"},        // not URL-safe
		{"slug": "", "title": "Otra"},                    // required
	} {
		if r := e.must(e.do("admin", "POST", legalURL, bad), 400); !slices.Equal(errorFields(r), []string{"slug"}) {
			t.Fatalf("%v: the 400 should name slug: %s", bad, r.Raw)
		}
	}
	if r := e.must(e.do("admin", "POST", legalURL, map[string]any{"slug": "x", "title": strings.Repeat("t", 121)}), 400); !slices.Equal(errorFields(r), []string{"title"}) {
		t.Fatalf("the 400 should name title: %s", r.Raw)
	}
	e.must(e.do("admin", "DELETE", cOne, nil), 204)
}
