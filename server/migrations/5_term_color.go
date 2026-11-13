package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
)

// Terms get an optional display colour (#rrggbb), e.g. the dish type label on recipe cards.
func init() {
	m.Register(func(app core.App) error {
		terms, err := app.FindCollectionByNameOrId("terms")
		if err != nil {
			return err
		}
		terms.Fields.Add(&core.TextField{Name: "color", Max: 7, Pattern: "^#[0-9a-fA-F]{6}$"})
		return app.Save(terms)
	}, func(app core.App) error {
		terms, err := app.FindCollectionByNameOrId("terms")
		if err != nil {
			return err
		}
		terms.Fields.RemoveByName("color")
		return app.Save(terms)
	})
}
