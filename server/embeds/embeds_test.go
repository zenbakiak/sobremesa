package embeds

import "testing"

func TestParse(t *testing.T) {
	cases := []struct{ in, provider, src string }{
		{"https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10", "youtube", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"},
		{"https://youtu.be/dQw4w9WgXcQ?si=x", "youtube", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"},
		{"https://youtube.com/shorts/dQw4w9WgXcQ", "youtube", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"},
		{"https://vimeo.com/76979871", "vimeo", "https://player.vimeo.com/video/76979871"},
		{"https://www.instagram.com/reel/C1a2B3c4D5e/?igsh=abc", "instagram", "https://www.instagram.com/reel/C1a2B3c4D5e/embed"},
		{"https://www.tiktok.com/@cocina.nl/video/7234567890123456789", "tiktok", "https://www.tiktok.com/embed/v2/7234567890123456789"},
		{"https://www.facebook.com/labnl/videos/1234567890/", "facebook",
			"https://www.facebook.com/plugins/video.php?href=https%3A%2F%2Ffacebook.com%2Flabnl%2Fvideos%2F1234567890%2F"},
		{"https://www.facebook.com/labnl/posts/pfbid0abc", "facebook",
			"https://www.facebook.com/plugins/post.php?href=https%3A%2F%2Ffacebook.com%2Flabnl%2Fposts%2Fpfbid0abc"},
		{"https://open.spotify.com/intl-es/track/4uLU6hMCjMI75M1A2tKUQC?si=1", "spotify", "https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC"},
		{"https://soundcloud.com/labnl/cabrito-al-pastor", "soundcloud", "https://w.soundcloud.com/player/?url=https%3A%2F%2Fsoundcloud.com%2Flabnl%2Fcabrito-al-pastor"},
		{"https://x.com/labnl/status/1790000000000000000", "x", "https://platform.twitter.com/embed/Tweet.html?id=1790000000000000000"},
		{"https://twitter.com/labnl/status/1790000000000000000", "x", "https://platform.twitter.com/embed/Tweet.html?id=1790000000000000000"},
	}
	for _, c := range cases {
		e, ok := Parse(c.in)
		if !ok || e.Provider != c.provider || e.Src != c.src {
			t.Errorf("Parse(%q) = %+v, %v; want %s %s", c.in, e, ok, c.provider, c.src)
		}
	}
	for _, bad := range []string{
		"https://evil.com/watch?v=dQw4w9WgXcQ",
		"javascript:alert(1)",
		"https://www.youtube.com/watch?v=short",
		"https://www.youtube.com/watch?v=dQw4w9WgXcQ\"><script>", // id pattern rejects it
		"https://vimeo.com/channels/staffpicks",
		"https://www.instagram.com/labnl/",
		"https://x.com/labnl",
		"https://www.facebook.com/",
	} {
		if e, ok := Parse(bad); ok {
			t.Errorf("Parse(%q) accepted: %+v", bad, e)
		}
	}
}

func TestNormalize(t *testing.T) {
	got, err := Normalize([]byte(`["https://youtu.be/dQw4w9WgXcQ", {"url": "https://vimeo.com/1"}, "  "]`))
	if err != nil || len(got) != 2 || got[0].Provider != "youtube" || got[1].Provider != "vimeo" {
		t.Fatalf("got %+v, %v", got, err)
	}
	// already-normalized items round-trip
	if again, err := Normalize([]byte(`[{"url":"https://vimeo.com/1","provider":"vimeo","src":"x"}]`)); err != nil || again[0].Src != "https://player.vimeo.com/video/1" {
		t.Fatalf("round trip: %+v, %v", again, err)
	}
	if _, err := Normalize([]byte(`["https://evil.com/v/1"]`)); err == nil {
		t.Fatal("accepted an unknown provider")
	}
	if got, err := Normalize(nil); err != nil || len(got) != 0 {
		t.Fatal("nil should be empty")
	}
}
