package mail

import (
	"os"
	"path/filepath"
	"regexp"
)

// Sample is example data for previews and the exported files.
func Sample(appURL, contact string) Data {
	recipe := appURL + "/recetas"
	return Data{Name: "Mariana", AppURL: appURL, Contact: contact, Action: appURL + "/#ejemplo",
		Info:        "2026-11-28 18:00:00.000Z - 189.203.0.1 Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
		Unsubscribe: appURL + "/correos/baja#ejemplo",
		Likes: []Like{
			{Who: "Invitadx", Recipe: "Cabrito al pastor", URL: recipe},
			{Who: "Rosa", Recipe: "Cabrito al pastor", URL: recipe},
			{Who: "Invitadx", Recipe: "Glorias de Linares", URL: recipe},
		},
		MoreLikes: 2, ManyRecipes: true,
		Recipes: []Recipe{
			{Title: "Cabrito al pastor", URL: recipe},
			{Title: "Glorias de Linares", URL: recipe},
			{Title: "Machacado con huevo", URL: recipe},
		},
	}
}

// pocketBase are the mails PocketBase sends itself: exported with its placeholders, so they can be pasted in the
// dashboard (Settings → Mail templates). {APP_URL} must then be the web's URL.
var pocketBase = map[string]string{"verify": "/verificar?token={TOKEN}", "reset_password": "/restablecer?token={TOKEN}",
	"auth_alert": "/recuperar"}

// html/template percent-encodes the braces of the placeholders inside href.
var encodedBrace = regexp.MustCompile(`(?i)%7b([A-Z_:a-z]+)%7d`)

// Export writes the HTML of every mail in every layout to dir/<template>/<mail>.html and returns the paths.
func Export(dir string, sample Data) ([]string, error) {
	paths := []string{}
	for _, tpl := range Templates {
		if err := os.MkdirAll(filepath.Join(dir, tpl), 0o755); err != nil {
			return nil, err
		}
		for _, m := range Mails {
			d := sample
			if path, ok := pocketBase[m]; ok {
				d.Name, d.Action, d.Info = "{RECORD:name}", "{APP_URL}"+path, "{ALERT_INFO}"
			}
			msg, err := Render(tpl, m, d)
			if err != nil {
				return nil, err
			}
			out := msg.HTML
			if _, ok := pocketBase[m]; ok {
				out = encodedBrace.ReplaceAllString(out, "{$1}")
			}
			p := filepath.Join(dir, tpl, m+".html")
			if err := os.WriteFile(p, []byte(out), 0o644); err != nil {
				return nil, err
			}
			paths = append(paths, p)
		}
	}
	return paths, nil
}
