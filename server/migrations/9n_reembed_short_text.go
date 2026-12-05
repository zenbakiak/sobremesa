package migrations

import (
	"crypto/sha256"
	"encoding/hex"

	"github.com/labnl/sobremesa/server/recipetext"
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
)

// The embedded text gets short (recipetext.Embed: title, summary, classifications, ingredients) so the story and
// the steps stop diluting the vector. Rewrites every recipe_index row with the new text and hash and clears its
// vector; the worker re-embeds them. Full-text search keeps the long text (recipes_fts is untouched). Down is a
// no-op: the old vectors are gone either way and the worker refills them.
func init() {
	m.Register(func(app core.App) error {
		col, err := app.FindCollectionByNameOrId("recipe_index")
		if err != nil {
			return err
		}
		recipes, err := app.FindAllRecords("recipes")
		if err != nil {
			return err
		}
		for _, r := range recipes {
			idx, err := app.FindFirstRecordByData("recipe_index", "recipe", r.Id)
			if err != nil {
				idx = core.NewRecord(col)
				idx.Set("recipe", r.Id)
			}
			text := recipetext.Embed(app, r)
			sum := sha256.Sum256([]byte(text))
			idx.Set("text", text)
			idx.Set("hash", hex.EncodeToString(sum[:]))
			idx.Set("vector", nil)
			if err := app.Save(idx); err != nil {
				return err
			}
		}
		return nil
	}, nil)
}
