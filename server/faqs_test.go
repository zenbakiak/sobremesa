package main

import (
	"slices"
	"strings"
	"testing"

	"github.com/pocketbase/dbx"
)

const (
	faqURL    = "/api/collections/faqs/records"
	faqCatURL = "/api/collections/faq_categories/records"
)

// PRD-16: the seed migration leaves the three categories of the design and two active questions in the first one.
func TestFaqSeed(t *testing.T) {
	e := newEnv(t)
	cats := e.must(e.do("", "GET", faqCatURL+"?sort=order", nil), 200).items()
	var got []string
	for _, c := range cats {
		got = append(got, c["slug"].(string)+"|"+c["name"].(string)+"|"+c["nav_label"].(string))
	}
	want := []string{
		"sobre-el-proyecto|Sobre el proyecto y el archivo|Sobre el proyecto",
		"recetas-y-memorias|Recetas y memorias|",
		"privacidad-en-la-mesa|Privacidad en la mesa|",
	}
	if !slices.Equal(got, want) {
		t.Fatalf("seeded categories %v, want %v", got, want)
	}
	faqs := e.must(e.do("", "GET", faqURL+"?sort=order", nil), 200).items()
	if len(faqs) != 2 || faqs[0]["question"] != "¿Qué es exactamente Sobremesa?" ||
		faqs[1]["question"] != "¿Tiene algún costo utilizar la plataforma?" {
		t.Fatalf("seeded questions: %v", faqs)
	}
	for _, f := range faqs {
		if f["category"] != cats[0]["id"] || f["active"] != true || f["author"] != "" || !strings.HasPrefix(f["answer"].(string), "Lorem ipsum") {
			t.Fatalf("seeded question: %v", f)
		}
	}
}

// PRD-16: only admins (and editors, PRD-24) write categories; the server fills the author and a unique slug.
func TestFaqCategories(t *testing.T) {
	e := newEnv(t)
	admin := e.users["admin"].Id

	for _, as := range []string{"", "reader", "author"} {
		if r := e.do(as, "POST", faqCatURL, map[string]any{"name": "Otra"}); r.Status != 400 && r.Status != 403 {
			t.Fatalf("%q created a category: %d %s", as, r.Status, r.Raw)
		}
	}

	// Slug from the name (lowercase, no accents, dashes); the author is the admin even when another id is sent.
	c := e.must(e.do("admin", "POST", faqCatURL, map[string]any{"name": "Cómo Cocinar, ¡Ya!", "author": e.users["author"].Id}), 200)
	if c.str("slug") != "como-cocinar-ya" || c.str("author") != admin || c.Body["order"] != 0.0 {
		t.Fatalf("create: %s", c.Raw)
	}
	// Same name → -2, -3; a sent slug is kept; a repeated sent slug is rejected.
	for _, want := range []string{"como-cocinar-ya-2", "como-cocinar-ya-3"} {
		if s := e.must(e.do("admin", "POST", faqCatURL, map[string]any{"name": "Cómo cocinar ya"}), 200).str("slug"); s != want {
			t.Fatalf("slug %q, want %q", s, want)
		}
	}
	if s := e.must(e.do("admin", "POST", faqCatURL, map[string]any{"name": "Algo", "slug": "mi-ancla"}), 200).str("slug"); s != "mi-ancla" {
		t.Fatalf("sent slug not kept: %q", s)
	}
	if r := e.must(e.do("admin", "POST", faqCatURL, map[string]any{"name": "Algo", "slug": "mi-ancla"}), 400); !slices.Equal(errorFields(r), []string{"slug"}) {
		t.Fatalf("the 400 should name slug: %s", r.Raw)
	}
	// Name required and ≤ 80; nav_label ≤ 40.
	if r := e.must(e.do("admin", "POST", faqCatURL, map[string]any{"name": ""}), 400); !slices.Equal(errorFields(r), []string{"name"}) {
		t.Fatalf("the 400 should name name: %s", r.Raw)
	}
	if r := e.must(e.do("admin", "POST", faqCatURL, map[string]any{"name": "x", "nav_label": strings.Repeat("a", 41)}), 400); !slices.Equal(errorFields(r), []string{"nav_label"}) {
		t.Fatalf("the 400 should name nav_label: %s", r.Raw)
	}

	// Anyone reads categories.
	e.must(e.do("", "GET", faqCatURL+"/"+c.str("id"), nil), 200)

	// Edits: only staff; the author never changes; an emptied slug is generated again.
	for _, as := range []string{"", "reader", "author"} {
		if r := e.do(as, "PATCH", faqCatURL+"/"+c.str("id"), map[string]any{"name": "x"}); r.Status != 403 && r.Status != 404 {
			t.Fatalf("%q edited a category: %d %s", as, r.Status, r.Raw)
		}
		if r := e.do(as, "DELETE", faqCatURL+"/"+c.str("id"), nil); r.Status != 403 && r.Status != 404 {
			t.Fatalf("%q deleted a category: %d %s", as, r.Status, r.Raw)
		}
	}
	u := e.must(e.do("admin", "PATCH", faqCatURL+"/"+c.str("id"), map[string]any{
		"name": "Recetas del norte", "slug": "", "author": e.users["author"].Id,
	}), 200)
	if u.str("author") != admin || u.str("slug") != "recetas-del-norte" {
		t.Fatalf("update: %s", u.Raw)
	}

	// A category with questions can't be deleted (clear message); once empty, it can.
	q := e.must(e.do("admin", "POST", faqURL, map[string]any{"question": "¿Y?", "answer": "Sí.", "category": c.str("id")}), 200)
	r := e.must(e.do("admin", "DELETE", faqCatURL+"/"+c.str("id"), nil), 400)
	if !strings.Contains(r.str("message"), "tiene preguntas") {
		t.Fatalf("delete message: %s", r.Raw)
	}
	if n, _ := e.app.CountRecords("faq_categories", dbx.HashExp{"id": c.str("id")}); n != 1 {
		t.Fatal("the category was deleted")
	}
	e.must(e.do("admin", "DELETE", faqURL+"/"+q.str("id"), nil), 204)
	e.must(e.do("admin", "DELETE", faqCatURL+"/"+c.str("id"), nil), 204)
}

// PRD-16: only admins (and editors, PRD-24) write questions; anonymous and non-staff see only the active ones; the server fills active
// and author.
func TestFaqs(t *testing.T) {
	e := newEnv(t)
	admin := e.users["admin"].Id
	cat, err := e.app.FindFirstRecordByData("faq_categories", "slug", "recetas-y-memorias")
	if err != nil {
		t.Fatal(err)
	}
	body := func(extra map[string]any) map[string]any {
		b := map[string]any{"question": "¿Cómo subo una receta?", "answer": "Desde **Mi cocina**.", "category": cat.Id}
		for k, v := range extra {
			b[k] = v
		}
		return b
	}

	for _, as := range []string{"", "reader", "author"} {
		if r := e.do(as, "POST", faqURL, body(nil)); r.Status != 400 && r.Status != 403 {
			t.Fatalf("%q created a question: %d %s", as, r.Status, r.Raw)
		}
	}

	// Defaults; the author is the admin even when another id is sent.
	r := e.must(e.do("admin", "POST", faqURL, body(map[string]any{"author": e.users["author"].Id})), 200)
	id := r.str("id")
	if r.Body["active"] != true || r.Body["order"] != 0.0 || r.str("author") != admin {
		t.Fatalf("defaults: %s", r.Raw)
	}
	hidden := e.must(e.do("admin", "POST", faqURL, body(map[string]any{"active": false, "order": 3})), 200)
	if hidden.Body["active"] != false || hidden.Body["order"] != 3.0 {
		t.Fatalf("values not kept: %s", hidden.Raw)
	}

	// Required fields and limits.
	bad := func(extra map[string]any, field string) {
		t.Helper()
		r := e.must(e.do("admin", "POST", faqURL, body(extra)), 400)
		if !slices.Equal(errorFields(r), []string{field}) {
			t.Fatalf("the 400 should name %s: %s", field, r.Raw)
		}
	}
	bad(map[string]any{"question": ""}, "question")
	bad(map[string]any{"question": strings.Repeat("a", 201)}, "question")
	bad(map[string]any{"answer": ""}, "answer")
	bad(map[string]any{"answer": strings.Repeat("a", 5001)}, "answer")
	bad(map[string]any{"category": ""}, "category")

	// Anonymous and non-staff see only active questions (2 seeded + 1); editors and admins see all.
	for _, as := range []string{"", "reader", "author"} {
		list := e.must(e.do(as, "GET", faqURL, nil), 200).items()
		if len(list) != 3 || slices.ContainsFunc(list, func(f map[string]any) bool { return f["id"] == hidden.str("id") }) {
			t.Fatalf("%q should list only active questions: %v", as, list)
		}
		e.must(e.do(as, "GET", faqURL+"/"+hidden.str("id"), nil), 404)
	}
	for _, as := range []string{"editor", "admin"} {
		if n := len(e.must(e.do(as, "GET", faqURL, nil), 200).items()); n != 4 {
			t.Fatalf("%s lists %d questions, want 4", as, n)
		}
	}

	// Edits: only staff; the author never changes.
	for _, as := range []string{"", "reader", "author"} {
		if r := e.do(as, "PATCH", faqURL+"/"+id, map[string]any{"question": "x"}); r.Status != 403 && r.Status != 404 {
			t.Fatalf("%q edited a question: %d %s", as, r.Status, r.Raw)
		}
		if r := e.do(as, "DELETE", faqURL+"/"+id, nil); r.Status != 403 && r.Status != 404 {
			t.Fatalf("%q deleted a question: %d %s", as, r.Status, r.Raw)
		}
	}
	u := e.must(e.do("admin", "PATCH", faqURL+"/"+hidden.str("id"), map[string]any{"author": e.users["author"].Id, "active": true}), 200)
	if u.str("author") != admin || u.Body["active"] != true {
		t.Fatalf("update: %s", u.Raw)
	}
	e.must(e.do("admin", "DELETE", faqURL+"/"+id, nil), 204)
}
