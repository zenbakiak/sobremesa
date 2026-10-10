package main

import (
	"bytes"
	"image"
	"image/color"
	"image/jpeg"
	"testing"

	"github.com/labnl/sobremesa/server/migrations"
)

// The cover's share thumbnail (og:image) is a 1200×630 crop.
func TestCoverShareThumb(t *testing.T) {
	e := newEnv(t)
	src := image.NewRGBA(image.Rect(0, 0, 1600, 1200)) // 4:3 photo
	for x := 0; x < 1600; x++ {
		for y := 0; y < 1200; y++ {
			src.Set(x, y, color.RGBA{uint8(x), uint8(y), 90, 255})
		}
	}
	var photo bytes.Buffer
	jpeg.Encode(&photo, src, nil)

	r := e.must(e.do("author", "POST", "/api/collections/recipes/records", multipartForm(
		map[string]string{"title": "Cabrito", "author": e.users["author"].Id}, "cover", "cabrito.jpg", "image/jpeg", photo.Bytes())), 200)
	url := "/api/files/" + r.str("collectionId") + "/" + r.str("id") + "/" + r.str("cover") + "?thumb=" + migrations.ShareThumb

	thumb := e.do("author", "GET", url, nil)
	if thumb.Status != 200 {
		t.Fatalf("thumb status %d", thumb.Status)
	}
	img, format, err := image.Decode(bytes.NewReader([]byte(thumb.Raw)))
	if err != nil {
		t.Fatal(err)
	}
	if b := img.Bounds(); b.Dx() != 1200 || b.Dy() != 630 || format != "jpeg" {
		t.Fatalf("thumb is %dx%d %s, want 1200x630 jpeg", b.Dx(), b.Dy(), format)
	}
}
