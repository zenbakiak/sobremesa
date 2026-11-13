package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
	"github.com/pocketbase/pocketbase/tools/types"
)

// Recipes written on the author platform (PRD-07): the ingredients as typed (the web parses them into
// ingredient_lines), who shared the recipe and their story, the author's memory, two optional photos
// and the stepper's current step.
var platformFields = []string{"ingredients_text", "shared_by", "own_recipe", "sharer_story", "memory",
	"manuscript_photo", "family_photo", "wizard_step"}

func init() {
	m.Register(func(app core.App) error {
		recipes, err := app.FindCollectionByNameOrId("recipes")
		if err != nil {
			return err
		}
		photo := func(name string) *core.FileField {
			return &core.FileField{Name: name, MaxSelect: 1, MaxSize: 2 << 20,
				MimeTypes: []string{"image/jpeg", "image/png", "image/webp"}, Thumbs: []string{"600x400", "1200x800", ShareThumb}}
		}
		recipes.Fields.Add(
			&core.TextField{Name: "ingredients_text", Max: 20000},
			&core.TextField{Name: "shared_by", Max: 80},
			&core.BoolField{Name: "own_recipe"},
			&core.TextField{Name: "sharer_story", Max: 1000},
			&core.TextField{Name: "memory", Max: 1000},
			photo("manuscript_photo"),
			photo("family_photo"),
			&core.NumberField{Name: "wizard_step", OnlyInt: true, Min: types.Pointer(0.0), Max: types.Pointer(3.0)},
		)
		return app.Save(recipes)
	}, func(app core.App) error {
		recipes, err := app.FindCollectionByNameOrId("recipes")
		if err != nil {
			return err
		}
		for _, f := range platformFields {
			recipes.Fields.RemoveByName(f)
		}
		return app.Save(recipes)
	})
}
