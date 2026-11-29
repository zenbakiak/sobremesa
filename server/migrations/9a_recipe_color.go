package migrations

import (
	"github.com/labnl/sobremesa/server/recipecolor"
	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
)

// Named 9a_ (not 10_): PocketBase orders migrations by file name as text, and "10_" sorts before "1_".
//
// Recipes get a colour (PRD-10): the dominant colour of the cover, "rgba(r, g, b, 0.70)", that the web paints as
// a veil over the hero panel. The server computes it on save; this fills it in for the recipes that have a cover.
func init() {
	m.Register(func(app core.App) error {
		recipes, err := app.FindCollectionByNameOrId("recipes")
		if err != nil {
			return err
		}
		recipes.Fields.Add(&core.TextField{Name: "color", Max: 32, Pattern: `^rgba\(\d{1,3}, \d{1,3}, \d{1,3}, 0\.\d{2}\)$`})
		if err := app.Save(recipes); err != nil {
			return err
		}
		withCover, err := app.FindAllRecords("recipes", dbx.NewExp("cover != ''"))
		if err != nil {
			return err
		}
		for _, r := range withCover {
			color, err := recipecolor.Cover(app, r)
			if err != nil {
				app.Logger().Warn("recipe color backfill: cover not read", "recipe", r.Id, "error", err)
				continue
			}
			// Straight to the table: saving the record would run the save hooks, which keep the stored colour.
			if _, err := app.DB().Update("recipes", dbx.Params{"color": color}, dbx.HashExp{"id": r.Id}).Execute(); err != nil {
				return err
			}
		}
		return nil
	}, func(app core.App) error {
		recipes, err := app.FindCollectionByNameOrId("recipes")
		if err != nil {
			return err
		}
		recipes.Fields.RemoveByName("color")
		return app.Save(recipes)
	})
}
