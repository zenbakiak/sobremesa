package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
)

// A taxonomy can be hidden from the public web (filters, recipe cards) while it still classifies recipes and feeds
// search. false = visible, so existing taxonomies need no backfill. Only admins write taxonomies (updateRule).
func init() {
	m.Register(func(app core.App) error {
		taxonomies, err := app.FindCollectionByNameOrId("taxonomies")
		if err != nil {
			return err
		}
		taxonomies.Fields.Add(&core.BoolField{Name: "hidden"})
		return app.Save(taxonomies)
	}, func(app core.App) error {
		taxonomies, err := app.FindCollectionByNameOrId("taxonomies")
		if err != nil {
			return err
		}
		taxonomies.Fields.RemoveByName("hidden")
		return app.Save(taxonomies)
	})
}
