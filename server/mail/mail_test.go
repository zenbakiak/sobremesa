package mail

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func sample() Data {
	d := Sample("https://web.test", "hola@sobremesa.eat")
	d.Name = `<b>Ana</b> & "Co"`
	d.Likes[0].Recipe = `<img src=x onerror=alert(1)>Cabrito`
	d.Recipes[0].Title = `<script>alert(1)</script>Tacos`
	d.Recipes[0].Image = "https://api.test/api/files/recipes/r1/foto.png?thumb=600x400"
	return d
}

func TestEveryMailInEveryLayout(t *testing.T) {
	for _, tpl := range Templates {
		for _, m := range Mails {
			msg, err := Render(tpl, m, sample())
			if err != nil {
				t.Fatalf("%s/%s: %v", tpl, m, err)
			}
			for _, bad := range []string{"<b>Ana</b>", "<script>", "<img src=x", ".webp"} {
				if strings.Contains(msg.HTML, bad) {
					t.Errorf("%s/%s: HTML contains %q", tpl, m, bad)
				}
			}
			for _, want := range []string{`lang="es"`, "max-width:600px", "https://web.test/correo/", "hola@sobremesa.eat"} {
				if !strings.Contains(msg.HTML, want) {
					t.Errorf("%s/%s: HTML lacks %q", tpl, m, want)
				}
			}
			if strings.Contains(msg.HTML, `overflow:hidden;"></div>`) {
				t.Errorf("%s/%s: empty preview text", tpl, m)
			}
			if msg.Subject == "" || strings.Contains(msg.Subject, "&amp;") || strings.Contains(msg.Subject, "&#") {
				t.Errorf("%s/%s: subject %q", tpl, m, msg.Subject)
			}
			if msg.Text == "" || strings.Contains(msg.Text, "<p") || strings.Contains(msg.Text, "&amp;") {
				t.Errorf("%s/%s: text version %q", tpl, m, msg.Text)
			}
			if !strings.Contains(msg.Text, "hola@sobremesa.eat") {
				t.Errorf("%s/%s: text without contact", tpl, m)
			}
		}
	}
}

func TestNameAndTitlesAreEscaped(t *testing.T) {
	msg, err := Render("cenefa", "welcome", sample())
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(msg.HTML, "¡&lt;b&gt;Ana&lt;/b&gt; &amp; &#34;Co&#34;, bienvenidx!") {
		t.Fatalf("name not escaped:\n%s", msg.HTML)
	}
	if !strings.Contains(msg.Text, `¡<b>Ana</b> & "Co", bienvenidx!`) {
		t.Fatalf("plain text should carry the name as is:\n%s", msg.Text)
	}
	likes, _ := Render("mosaico", "likes", sample())
	if !strings.Contains(likes.HTML, "&lt;img src=x onerror=alert(1)&gt;Cabrito") {
		t.Fatal("recipe title not escaped in the likes digest")
	}
	if likes.Subject != `¡<b>Ana</b> & "Co", a alguien le ha encantado tu receta!` {
		t.Fatalf("subject = %q", likes.Subject)
	}
	follow, _ := Render("carta", "follow_up", sample())
	if !strings.Contains(follow.HTML, "&lt;script&gt;alert(1)&lt;/script&gt;Tacos") {
		t.Fatal("recipe title not escaped in the follow-up")
	}
}

func TestLayoutsLookDifferent(t *testing.T) {
	marks := map[string]string{"cenefa": "cenefa.png", "mosaico": "perfil-cabecera.jpg", "carta": "Querida/o "}
	for tpl := range marks {
		msg, _ := Render(tpl, "welcome", sample())
		for other, otherMark := range marks {
			if got := strings.Contains(msg.HTML, otherMark); got != (other == tpl) {
				t.Errorf("%s: contains %q = %v", tpl, otherMark, got)
			}
		}
	}
	anon := sample()
	anon.Name = ""
	msg, _ := Render("carta", "welcome", anon)
	if strings.Contains(msg.HTML, "Querida/o") || !strings.Contains(msg.HTML, "¡Hola!") {
		t.Fatal("carta without a name should greet ¡Hola!")
	}
}

func TestLikesDigestContent(t *testing.T) {
	d := sample()
	msg, _ := Render("cenefa", "likes", d)
	for _, want := range []string{"¡A Invitadx le ha gustado tu receta!", "¡A Rosa le ha gustado tu receta! Cabrito al pastor", "y 2 más.", "Ver tus recetas"} {
		if !strings.Contains(strings.ReplaceAll(msg.Text, " (https://web.test/recetas)", ""), want) {
			t.Errorf("text lacks %q:\n%s", want, msg.Text)
		}
	}
	d.MoreLikes, d.ManyRecipes = 0, false
	msg, _ = Render("cenefa", "likes", d)
	if strings.Contains(msg.Text, "más.") || !strings.Contains(msg.Text, "Ver tu receta:") {
		t.Fatalf("one recipe, no more hearts:\n%s", msg.Text)
	}
}

func TestUnsubscribeLineOnlyWhenGiven(t *testing.T) {
	d := sample()
	msg, _ := Render("mosaico", "follow_up", d)
	if !strings.Contains(msg.HTML, `href="https://web.test/correos/baja#ejemplo"`) || !strings.Contains(msg.Text, "dejar de recibir notificaciones") {
		t.Fatal("notification mail without unsubscribe link")
	}
	msg, _ = Render("mosaico", "welcome", d) // Unsubscribe set, but welcome is transactional
	if strings.Contains(msg.HTML, "dejar de recibir") || strings.Contains(msg.Text, "dejar de recibir") {
		t.Fatal("transactional mail with unsubscribe line")
	}
}

func TestUnknownTemplateOrMail(t *testing.T) {
	if _, err := Render("otra", "welcome", sample()); err == nil {
		t.Fatal("unknown layout rendered")
	}
	if _, err := Render("cenefa", "otro", sample()); err == nil {
		t.Fatal("unknown mail rendered")
	}
}

func TestToText(t *testing.T) {
	got := toText(`<h1>Hola</h1>
	<p style="x">Ve <a href="https://a.test/?x=1&amp;y=2" style="c">la receta</a>
	ahora.</p><p><a href="https://a.test/l">https://a.test/l</a></p><a href="https://a.test"><img src="i.png"></a>`)
	want := "Hola\n\nVe la receta (https://a.test/?x=1&y=2) ahora.\n\nhttps://a.test/l\n"
	if got != want {
		t.Fatalf("toText = %q, want %q", got, want)
	}
}

func TestExportWritesEveryMailInEveryLayout(t *testing.T) {
	dir := t.TempDir()
	paths, err := Export(dir, Sample("https://web.test", "hola@sobremesa.eat"))
	if err != nil {
		t.Fatal(err)
	}
	if len(paths) != 21 {
		t.Fatalf("%d files, want 21 (3 layouts × 7 mails)", len(paths))
	}
	for _, tpl := range Templates {
		for _, m := range Mails {
			b, err := os.ReadFile(filepath.Join(dir, tpl, m+".html"))
			if err != nil {
				t.Fatal(err)
			}
			s := string(b)
			pb := m == "verify" || m == "reset_password" || m == "auth_alert"
			if strings.Contains(s, "{TOKEN}") != (pb && m != "auth_alert") || (!pb && strings.Contains(s, "{RECORD:name}")) ||
				strings.Contains(s, "{ALERT_INFO}") != (m == "auth_alert") {
				t.Errorf("%s/%s: PocketBase placeholders wrong", tpl, m)
			}
			if pb && strings.Contains(strings.ToLower(s), "%7b") {
				t.Errorf("%s/%s: encoded placeholder left", tpl, m)
			}
		}
	}
	if b, _ := os.ReadFile(filepath.Join(dir, "carta", "verify.html")); !strings.Contains(string(b), "Querida/o {RECORD:name}:") {
		t.Fatal("verify without PocketBase's name placeholder")
	}
	if b, _ := os.ReadFile(filepath.Join(dir, "mosaico", "auth_alert.html")); !strings.Contains(string(b), `href="{APP_URL}/recuperar"`) {
		t.Fatal("auth alert does not link to {APP_URL}/recuperar")
	}
	b, _ := os.ReadFile(filepath.Join(dir, "cenefa", "reset_password.html"))
	if !strings.Contains(string(b), `href="{APP_URL}/restablecer?token={TOKEN}"`) {
		t.Fatal("reset link is not PocketBase's placeholder URL")
	}
}
