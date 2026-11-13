package main

import (
	"bytes"
	"fmt"
	"image"
	"image/color"
	"image/png"
	"testing"

	"github.com/labnl/sobremesa/server/recipecolor"
)

// The recipe colour (PRD-10): the cover's dominant colour, computed by the server; nobody writes it.

func solidPNG(c color.Color) []byte {
	img := image.NewRGBA(image.Rect(0, 0, 32, 32))
	for y := range 32 {
		for x := range 32 {
			img.Set(x, y, c)
		}
	}
	var b bytes.Buffer
	png.Encode(&b, img)
	return b.Bytes()
}

func rgba(t *testing.T, s string) (r, g, b int, a float64) {
	t.Helper()
	if _, err := fmt.Sscanf(s, "rgba(%d, %d, %d, %g)", &r, &g, &b, &a); err != nil {
		t.Fatalf("color %q: %v", s, err)
	}
	return
}

func TestRecipeColorFromCover(t *testing.T) {
	e := newEnv(t)
	created := e.must(e.do("author", "POST", recipesURL, multipartForm(
		map[string]string{"title": "Asado de puerco", "author": e.users["author"].Id, "color": "rgba(1, 2, 3, 0.50)"},
		"cover", "roja.png", "image/png", solidPNG(color.RGBA{190, 30, 25, 255}))), 200)
	r, g, b, a := rgba(t, created.str("color"))
	if a != 0.7 || r < 2*g || r < 2*b {
		t.Fatalf("red cover → %s, want a red at 0.70 (the color sent is ignored)", created.str("color"))
	}
	url := recipesURL + "/" + created.str("id")

	// The stored cover gives the same colour (what the migration backfills from).
	if c, err := recipecolor.Cover(e.app, e.byID(created.str("id"))); err != nil || c != created.str("color") {
		t.Fatalf("stored cover → %q, %v; want %s", c, err, created.str("color"))
	}

	// The author can't set it…
	got := e.must(e.do("author", "PATCH", url, map[string]any{"color": "rgba(1, 2, 3, 0.50)", "title": "Asado"}), 200)
	if got.str("color") != created.str("color") {
		t.Fatalf("author's color kept: %s", got.str("color"))
	}
	// …nor the editor.
	got = e.must(e.do("editor", "PATCH", url, map[string]any{"color": "rgba(1, 2, 3, 0.50)"}), 200)
	if got.str("color") != created.str("color") {
		t.Fatalf("editor's color kept: %s", got.str("color"))
	}

	// A new cover recomputes it.
	got = e.must(e.do("author", "PATCH", url, multipartForm(nil, "cover", "azul.png", "image/png",
		solidPNG(color.RGBA{25, 50, 190, 255}))), 200)
	if r, g, b, _ := rgba(t, got.str("color")); b < 2*r || b < 2*g {
		t.Fatalf("blue cover → %s, want a blue", got.str("color"))
	}

	// Removing the cover clears it.
	got = e.must(e.do("author", "PATCH", url, map[string]any{"cover": nil}), 200)
	if got.str("color") != "" {
		t.Fatalf("no cover → %q, want empty", got.str("color"))
	}
}

func TestRecipeColorWithoutCover(t *testing.T) {
	e := newEnv(t)
	got := e.must(e.do("author", "POST", recipesURL, map[string]any{
		"title": "Frijoles", "author": e.users["author"].Id, "color": "rgba(1, 2, 3, 0.50)"}), 200)
	if got.str("color") != "" {
		t.Fatalf("no cover → %q, want empty", got.str("color"))
	}
}

// Sending color back as read doesn't count as editing a published recipe: only its status changes.
func TestRecipeColorIsNotContent(t *testing.T) {
	e := newEnv(t)
	pub := e.recipe("author", map[string]any{"title": "Publicada", "status": "published"})
	e.must(e.do("author", "PATCH", recipesURL+"/"+pub.Id, map[string]any{"status": "draft", "color": "rgba(1, 2, 3, 0.50)"}), 200)
	if c := e.reload(pub).GetString("color"); c != "" {
		t.Fatalf("color = %q", c)
	}
}

// A cover that can't be decoded leaves the colour empty and doesn't stop the save.
func TestRecipeColorUnreadableCover(t *testing.T) {
	e := newEnv(t)
	png := solidPNG(color.RGBA{190, 30, 25, 255})
	got := e.must(e.do("author", "POST", recipesURL, multipartForm(
		map[string]string{"title": "Rota", "author": e.users["author"].Id, "color": "rgba(1, 2, 3, 0.50)"},
		"cover", "rota.png", "image/png", png[:len(png)/2])), 200)
	if got.str("cover") == "" || got.str("color") != "" {
		t.Fatalf("truncated cover → cover %q, color %q; want the cover saved and no color", got.str("cover"), got.str("color"))
	}
}
