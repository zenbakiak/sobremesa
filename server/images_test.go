package main

import (
	"slices"
	"testing"
)

// PRD-13: no image over 2 MB is stored (2 MB exactly enters); video, audio and PDF keep their limits.
func TestImageLimits(t *testing.T) {
	e := newEnv(t)
	tooBig, justRight := fileOf("jpg", 2*mb+1), fileOf("jpg", 2*mb)
	rejected := func(r res, field string) {
		t.Helper()
		e.must(r, 400)
		if !slices.Equal(errorFields(r), []string{field}) {
			t.Fatalf("the 400 should name %s: %s", field, r.Raw)
		}
	}

	// Recipe cover, on create and on update.
	coverForm := func(data []byte) form {
		return multipartForm(map[string]string{"title": "Cabrito", "author": e.users["author"].Id}, "cover", "c.jpg", "image/jpeg", data)
	}
	rejected(e.do("author", "POST", recipesURL, coverForm(tooBig)), "cover")
	id := e.must(e.do("author", "POST", recipesURL, coverForm(justRight)), 200).str("id")
	rejected(e.do("author", "PATCH", recipesURL+"/"+id, multipartForm(nil, "cover", "c.jpg", "image/jpeg", tooBig)), "cover")

	// Avatar: 2 MB and JPG, PNG or WebP only.
	me := "/api/collections/users/records/" + e.users["reader"].Id
	rejected(e.do("reader", "PATCH", me, multipartForm(nil, "avatar", "a.jpg", "image/jpeg", tooBig)), "avatar")
	gif := []byte("GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\xff\xff\xff!\xf9\x04\x01\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;")
	rejected(e.do("reader", "PATCH", me, multipartForm(nil, "avatar", "a.gif", "image/gif", gif)), "avatar")
	if r := e.must(e.do("reader", "PATCH", me, multipartForm(nil, "avatar", "a.jpg", "image/jpeg", justRight)), 200); r.str("avatar") == "" {
		t.Fatalf("avatar not stored: %s", r.Raw)
	}

	// Media: images of any note kind (story has no limits of its own), on create and on replace; videos still enter.
	story := e.note("author", map[string]any{"kind": "story"})
	rejected(e.upload("author", story.Id, "f.jpg", "image/jpeg", tooBig, nil), "file")
	rejected(e.upload("author", story.Id, "f.png", "image/png", tooBig, nil), "file") // the content counts, not the name
	m := e.must(e.upload("author", story.Id, "f.jpg", "image/jpeg", justRight, nil), 200)
	rejected(e.do("author", "PATCH", mediaURL+"/"+m.str("id"), multipartForm(nil, "file", "f.jpg", "image/jpeg", tooBig)), "file")
	e.must(e.upload("author", story.Id, "clip.mp4", "video/mp4", fileOf("mp4", 20*mb), nil), 200)
	e.must(e.upload("author", story.Id, "p.pdf", "application/pdf", append(pdf, make([]byte, 3*mb)...), nil), 200)
}
