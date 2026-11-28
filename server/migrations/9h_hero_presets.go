package migrations

import (
	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
)

// Named 9h_ (9g_ is taken by another branch). More hero slide transitions (PRD-14, extended in a quickfix).
// Down goes back to the five original presets; slides using a new one become "fade" first, so no stored value is
// left outside the select.
func init() {
	m.Register(func(app core.App) error {
		return setHeroPresets(app, []string{"fade", "slide-left", "slide-right", "slide-up", "slide-down",
			"zoom", "zoom-out", "ken-burns", "blur", "wipe", "circle", "flip", "rise"})
	}, func(app core.App) error {
		original := []string{"fade", "slide-left", "slide-up", "zoom", "blur"}
		keep := make([]any, len(original))
		for i, v := range original {
			keep[i] = v
		}
		if _, err := app.DB().Update("hero_slides", dbx.Params{"preset": "fade"}, dbx.NotIn("preset", keep...)).Execute(); err != nil {
			return err
		}
		return setHeroPresets(app, original)
	})
}

func setHeroPresets(app core.App, values []string) error {
	slides, err := app.FindCollectionByNameOrId("hero_slides")
	if err != nil {
		return err
	}
	slides.Fields.GetByName("preset").(*core.SelectField).Values = values
	return app.Save(slides)
}
