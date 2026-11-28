package migrations

import (
	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
	"github.com/pocketbase/pocketbase/tools/types"
)

// Extra photos of a recipe's story (PRD-18): a media item now belongs to a note or to a recipe (never both, never
// neither; server/notes.go checks that, the image types, 2 MB and at most 3 per recipe). The rules for notes stay as
// they were. Each branch first asks that its relation is set: with it empty, `note.author = @request.auth.id` compares
// ” to ” for an anonymous visitor and would let them in.
const (
	mediaOfNote   = `note != "" && (` + visibleMedia + `)`
	mediaOfRecipe = `recipe != "" && (recipe.status = "published" || recipe.author = @request.auth.id || @request.auth.role = "editor" || @request.auth.role = "admin")`
	mediaCreate4  = `@request.auth.id != "" && @request.body.note.author = @request.auth.id`
	mediaUpdate4  = `(note.author = @request.auth.id || @request.auth.role = "editor" || @request.auth.role = "admin") &&
			(@request.body.note:isset = false || @request.body.note = note)`
	mediaDelete4 = `note.author = @request.auth.id || @request.auth.role = "admin"`
	// Recipe media: only drafts change for their author (like the rest of the recipe); editors and admins always.
	recipeMediaWriter = `recipe != "" && ((recipe.author = @request.auth.id && recipe.status = "draft") || @request.auth.role = "editor" || @request.auth.role = "admin")`
	sameParent        = `(@request.body.note:isset = false || @request.body.note = note) && (@request.body.recipe:isset = false || @request.body.recipe = recipe)`
)

func init() {
	m.Register(func(app core.App) error {
		media, err := app.FindCollectionByNameOrId("media")
		if err != nil {
			return err
		}
		media.Fields.GetByName("note").(*core.RelationField).Required = false
		media.Fields.Add(&core.RelationField{Name: "recipe", CollectionId: "sm_recipes", MaxSelect: 1, CascadeDelete: true})
		visible := `(` + mediaOfNote + `) || (` + mediaOfRecipe + `)`
		media.ListRule, media.ViewRule = types.Pointer(visible), types.Pointer(visible)
		media.CreateRule = types.Pointer(`@request.auth.id != "" && (@request.body.note.author = @request.auth.id ||
			(@request.body.recipe.author = @request.auth.id && @request.body.recipe.status = "draft"))`)
		media.UpdateRule = types.Pointer(`((note != "" && (note.author = @request.auth.id || @request.auth.role = "editor" || @request.auth.role = "admin")) ||
			(` + recipeMediaWriter + `)) && ` + sameParent)
		media.DeleteRule = types.Pointer(`(note != "" && (` + mediaDelete4 + `)) || (` + recipeMediaWriter + `)`)
		media.AddIndex("idx_media_recipe", false, "recipe, sort", "")
		return app.Save(media)
	}, func(app core.App) error {
		// note can only be required again without recipe media: the down deletes them (and their files), the same way
		// the down of migration 4 drops the whole collection.
		return app.RunInTransaction(func(tx core.App) error {
			list, err := tx.FindAllRecords("media", dbx.NewExp(`recipe != ''`))
			if err != nil {
				return err
			}
			for _, r := range list {
				if err := tx.Delete(r); err != nil {
					return err
				}
			}
			media, err := tx.FindCollectionByNameOrId("media")
			if err != nil {
				return err
			}
			media.RemoveIndex("idx_media_recipe")
			media.Fields.RemoveByName("recipe")
			media.Fields.GetByName("note").(*core.RelationField).Required = true
			media.ListRule, media.ViewRule = types.Pointer(visibleMedia), types.Pointer(visibleMedia)
			media.CreateRule, media.UpdateRule, media.DeleteRule = types.Pointer(mediaCreate4), types.Pointer(mediaUpdate4), types.Pointer(mediaDelete4)
			return tx.Save(media)
		})
	})
}
