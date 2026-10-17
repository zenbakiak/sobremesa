// Package embeds turns a pasted video/audio/post link into the provider's iframe URL.
// No network calls (no oEmbed): the iframe URL is built from ids matched by strict patterns,
// so whatever the web renders as an iframe src always points to a known provider.
package embeds

import (
	"encoding/json"
	"fmt"
	"net/url"
	"regexp"
	"strings"
)

// Embed is one item of notes.embeds. Src is the iframe URL; URL is what the person pasted.
type Embed struct {
	URL      string `json:"url"`
	Provider string `json:"provider"`
	Src      string `json:"src"`
}

var (
	ytID      = regexp.MustCompile(`^[\w-]{11}$`)
	digits    = regexp.MustCompile(`^\d+$`)
	igPath    = regexp.MustCompile(`^/(p|reel|tv)/([\w-]+)`)
	tiktok    = regexp.MustCompile(`^/@[\w.-]+/video/(\d+)`)
	spotify   = regexp.MustCompile(`^(?:/intl-[\w-]+)?/(track|album|playlist|episode|show|artist)/(\w+)`)
	tweet     = regexp.MustCompile(`^/\w+/status/(\d+)`)
	soundPath = regexp.MustCompile(`^/[\w-]+/[\w-]+(/[\w-]+)?/?$`)
)

// Parse recognizes YouTube, Vimeo, Instagram, TikTok, Facebook, Spotify, SoundCloud and X links.
func Parse(raw string) (Embed, bool) {
	u, err := url.Parse(strings.TrimSpace(raw))
	if err != nil || (u.Scheme != "https" && u.Scheme != "http") {
		return Embed{}, false
	}
	host := strings.TrimPrefix(strings.TrimPrefix(strings.ToLower(u.Hostname()), "www."), "m.")
	path := u.Path
	clean := "https://" + host + path // canonical link for the "query-encoded" providers
	e := Embed{URL: strings.TrimSpace(raw)}
	seg := strings.Split(strings.Trim(path, "/"), "/")

	switch host {
	case "youtube.com", "music.youtube.com", "youtube-nocookie.com", "youtu.be":
		id := u.Query().Get("v")
		if host == "youtu.be" {
			id = seg[0]
		} else if len(seg) == 2 && (seg[0] == "shorts" || seg[0] == "embed" || seg[0] == "live") {
			id = seg[1]
		}
		if ytID.MatchString(id) {
			e.Provider, e.Src = "youtube", "https://www.youtube-nocookie.com/embed/"+id
		}
	case "vimeo.com", "player.vimeo.com":
		if id := seg[len(seg)-1]; digits.MatchString(id) {
			e.Provider, e.Src = "vimeo", "https://player.vimeo.com/video/"+id
		}
	case "instagram.com":
		if m := igPath.FindStringSubmatch(path); m != nil {
			e.Provider, e.Src = "instagram", "https://www.instagram.com/"+m[1]+"/"+m[2]+"/embed"
		}
	case "tiktok.com":
		if m := tiktok.FindStringSubmatch(path); m != nil {
			e.Provider, e.Src = "tiktok", "https://www.tiktok.com/embed/v2/"+m[1]
		}
	case "facebook.com", "fb.watch":
		plugin := "post"
		if host == "fb.watch" || strings.Contains(path, "/videos/") || strings.HasPrefix(path, "/reel/") || path == "/watch/" || path == "/watch" {
			plugin = "video"
		}
		href := clean
		if v := u.Query().Get("v"); v != "" && digits.MatchString(v) {
			href += "?v=" + v
		}
		if len(path) > 1 {
			e.Provider, e.Src = "facebook", "https://www.facebook.com/plugins/"+plugin+".php?href="+url.QueryEscape(href)
		}
	case "open.spotify.com":
		if m := spotify.FindStringSubmatch(path); m != nil {
			e.Provider, e.Src = "spotify", "https://open.spotify.com/embed/"+m[1]+"/"+m[2]
		}
	case "soundcloud.com":
		if soundPath.MatchString(path) {
			e.Provider, e.Src = "soundcloud", "https://w.soundcloud.com/player/?url="+url.QueryEscape(clean)
		}
	case "x.com", "twitter.com", "mobile.twitter.com":
		if m := tweet.FindStringSubmatch(path); m != nil {
			e.Provider, e.Src = "x", "https://platform.twitter.com/embed/Tweet.html?id="+m[1]
		}
	}
	return e, e.Provider != ""
}

// Normalize reads notes.embeds as sent by a client (a list of links, or of {url} objects) and
// returns the stored form. Errors name the first link no provider recognizes.
func Normalize(raw []byte) ([]Embed, error) {
	var items []json.RawMessage
	if len(raw) == 0 || string(raw) == "null" {
		return []Embed{}, nil
	}
	if err := json.Unmarshal(raw, &items); err != nil {
		return nil, fmt.Errorf("se esperaba una lista de enlaces")
	}
	out := []Embed{}
	for _, it := range items {
		var link string
		if json.Unmarshal(it, &link) != nil {
			var obj struct{ URL string }
			json.Unmarshal(it, &obj)
			link = obj.URL
		}
		if strings.TrimSpace(link) == "" {
			continue
		}
		e, ok := Parse(link)
		if !ok {
			return nil, fmt.Errorf("enlace no compatible: %s", link)
		}
		out = append(out, e)
	}
	return out, nil
}
