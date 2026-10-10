package migrations

import (
	"slices"

	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
)

// ShareThumb is the cover crop used as og:image: 1200×630 (1.91:1), center-cropped JPEG,
// the size WhatsApp, Facebook, X and Telegram previews expect.
const ShareThumb = "1200x630"

func init() {
	m.Register(func(app core.App) error {
		return setCoverThumb(app, true)
	}, func(app core.App) error {
		return setCoverThumb(app, false)
	})
}

func setCoverThumb(app core.App, add bool) error {
	recipes, err := app.FindCollectionByNameOrId("recipes")
	if err != nil {
		return err
	}
	cover := recipes.Fields.GetByName("cover").(*core.FileField)
	cover.Thumbs = slices.DeleteFunc(cover.Thumbs, func(s string) bool { return s == ShareThumb })
	if add {
		cover.Thumbs = append(cover.Thumbs, ShareThumb)
	}
	return app.Save(recipes)
}
