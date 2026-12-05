package main

import (
	"slices"
	"strings"
	"testing"

	"github.com/pocketbase/pocketbase/core"
)

const heroURL = "/api/collections/hero_slides/records"

func heroForm(fields map[string]string) form {
	return multipartForm(fields, "background_image", "fondo.jpg", "image/jpeg", fileOf("jpg", 1024))
}

// PRD-14: only admins (and editors, PRD-24) write hero slides; the server fills preset, duration, active and author.
func TestHeroSlides(t *testing.T) {
	e := newEnv(t)
	admin := e.users["admin"].Id

	// Nobody but staff creates, edits or deletes.
	for _, as := range []string{"", "reader", "author"} {
		if r := e.do(as, "POST", heroURL, heroForm(map[string]string{"content": "Hola"})); r.Status != 400 && r.Status != 403 {
			t.Fatalf("%q created a slide: %d %s", as, r.Status, r.Raw)
		}
	}

	// Defaults; the author is the admin even when another id is sent.
	r := e.must(e.do("admin", "POST", heroURL, heroForm(map[string]string{"content": "# Sobremesa", "author": e.users["author"].Id})), 200)
	id := r.str("id")
	if r.str("preset") != "fade" || r.Body["duration"] != 5000.0 || r.Body["active"] != true || r.Body["order"] != 0.0 {
		t.Fatalf("defaults not applied: %s", r.Raw)
	}
	if r.str("author") != admin || r.str("background_image") == "" {
		t.Fatalf("author %q, want %q (image %q)", r.str("author"), admin, r.str("background_image"))
	}

	// Values sent are kept; active=false is respected.
	hidden := e.must(e.do("admin", "POST", heroURL, heroForm(map[string]string{
		"preset": "zoom", "duration": "8000", "order": "2", "active": "false",
	})), 200)
	if hidden.str("preset") != "zoom" || hidden.Body["duration"] != 8000.0 || hidden.Body["order"] != 2.0 || hidden.Body["active"] != false {
		t.Fatalf("values not kept: %s", hidden.Raw)
	}

	// Invalid values and missing image.
	bad := func(fields map[string]string, field string) {
		t.Helper()
		r := e.must(e.do("admin", "POST", heroURL, heroForm(fields)), 400)
		if !slices.Equal(errorFields(r), []string{field}) {
			t.Fatalf("the 400 should name %s: %s", field, r.Raw)
		}
	}
	bad(map[string]string{"preset": "spin"}, "preset")
	bad(map[string]string{"duration": "999"}, "duration")
	bad(map[string]string{"duration": "1500.5"}, "duration")
	if r := e.must(e.do("admin", "POST", heroURL, map[string]any{"content": "sin fondo"}), 400); !slices.Equal(errorFields(r), []string{"background_image"}) {
		t.Fatalf("the 400 should name background_image: %s", r.Raw)
	}

	// Anonymous and non-staff see only active slides; editors and admins see all.
	for _, as := range []string{"", "reader", "author"} {
		list := e.must(e.do(as, "GET", heroURL, nil), 200).items()
		if len(list) != 1 || list[0]["id"] != id {
			t.Fatalf("%q should list only the active slide: %v", as, list)
		}
		e.must(e.do(as, "GET", heroURL+"/"+hidden.str("id"), nil), 404)
	}
	for _, as := range []string{"editor", "admin"} {
		if n := len(e.must(e.do(as, "GET", heroURL, nil), 200).items()); n != 2 {
			t.Fatalf("%s lists %d slides, want 2", as, n)
		}
	}

	// Edits: only staff; the author never changes; emptied preset and duration fall back to the defaults.
	for _, as := range []string{"", "reader", "author"} {
		if r := e.do(as, "PATCH", heroURL+"/"+id, map[string]any{"content": "x"}); r.Status != 403 && r.Status != 404 {
			t.Fatalf("%q edited a slide: %d %s", as, r.Status, r.Raw)
		}
		if r := e.do(as, "DELETE", heroURL+"/"+id, nil); r.Status != 403 && r.Status != 404 {
			t.Fatalf("%q deleted a slide: %d %s", as, r.Status, r.Raw)
		}
	}
	u := e.must(e.do("admin", "PATCH", heroURL+"/"+hidden.str("id"), map[string]any{
		"author": e.users["author"].Id, "preset": "", "duration": 0, "content": "editado",
	}), 200)
	if u.str("author") != admin || u.str("preset") != "fade" || u.Body["duration"] != 5000.0 || u.str("content") != "editado" {
		t.Fatalf("update: %s", u.Raw)
	}
	e.must(e.do("admin", "PATCH", heroURL+"/"+id, map[string]any{"preset": "spin"}), 400)
	e.must(e.do("admin", "DELETE", heroURL+"/"+id, nil), 204)
}

// Quickfix: 9h_hero_presets adds transitions; an admin creates a slide with each one, unknown values still fail.
func TestHeroSlidePresets(t *testing.T) {
	e := newEnv(t)
	for _, preset := range []string{"slide-right", "slide-down", "zoom-out", "ken-burns", "wipe", "circle", "flip", "rise"} {
		r := e.must(e.do("admin", "POST", heroURL, heroForm(map[string]string{"preset": preset})), 200)
		if r.str("preset") != preset {
			t.Fatalf("preset %q not kept: %s", preset, r.Raw)
		}
	}
	r := e.must(e.do("admin", "POST", heroURL, heroForm(map[string]string{"preset": "spin"})), 400)
	if !slices.Equal(errorFields(r), []string{"preset"}) {
		t.Fatalf("the 400 should name preset: %s", r.Raw)
	}

	// Down: slides with a new preset become "fade" and the select is back to the five originals.
	flip := e.must(e.do("admin", "POST", heroURL, heroForm(map[string]string{"preset": "flip"})), 200).str("id")
	zoom := e.must(e.do("admin", "POST", heroURL, heroForm(map[string]string{"preset": "zoom"})), 200).str("id")
	i := slices.IndexFunc(core.AppMigrations.Items(), func(m *core.Migration) bool { return strings.Contains(m.File, "9h_hero_presets") })
	if i < 0 {
		t.Fatal("9h_hero_presets is not registered")
	}
	if err := core.AppMigrations.Items()[i].Down(e.app); err != nil {
		t.Fatal(err)
	}
	for id, want := range map[string]string{flip: "fade", zoom: "zoom"} {
		if r := e.must(e.do("admin", "GET", heroURL+"/"+id, nil), 200); r.str("preset") != want {
			t.Fatalf("after down, preset %q, want %q", r.str("preset"), want)
		}
	}
	e.must(e.do("admin", "POST", heroURL, heroForm(map[string]string{"preset": "flip"})), 400)
}
