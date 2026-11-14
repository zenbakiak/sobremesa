package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
	"github.com/pocketbase/pocketbase/tools/types"
)

// Recipe albums (PRD-11): new kinds of note (quotes, photo and illustration sets, a video, an audio), where a poem or
// quote comes from (attribution), the signature shown instead of the author's name, alt text for each media item and
// bookmarks. Anyone signed in (readers too) pastes notes, always into a recipe; notes without one stay valid.
// Per-kind limits (body length, files, embeds) live in server/notes.go.
const noteCreateRule4 = `@request.auth.id != "" && @request.auth.role != "reader" && @request.body.author = @request.auth.id &&
			(@request.body.recipe:isset = false || @request.body.recipe = "" || @request.body.recipe.author = @request.auth.id || @request.body.recipe.status = "published")`

func init() {
	m.Register(func(app core.App) error {
		notes, err := app.FindCollectionByNameOrId("notes")
		if err != nil {
			return err
		}
		kind := notes.Fields.GetByName("kind").(*core.SelectField)
		kind.Values = []string{"story", "memory", "poem", "quote", "photo_set", "illustration_set", "video", "audio"}
		notes.Fields.Add(
			&core.TextField{Name: "attribution", Max: 200},
			&core.TextField{Name: "signature", Max: 120},
		)
		// The recipe is now required and must be published; its own author may still paste into it while it's a
		// draft, as before. body keeps its field limit (20 000) so older, longer notes stay valid.
		notes.CreateRule = types.Pointer(`@request.auth.id != "" && @request.body.author = @request.auth.id &&
			@request.body.recipe != "" && (@request.body.recipe.status = "published" || @request.body.recipe.author = @request.auth.id)`)
		if err := app.Save(notes); err != nil {
			return err
		}

		media, err := app.FindCollectionByNameOrId("media")
		if err != nil {
			return err
		}
		media.Fields.Add(&core.TextField{Name: "alt", Max: 300})
		if err := app.Save(media); err != nil {
			return err
		}

		// target: same format as stats ("recipes/<id>", "notes/<id>", "media/<id>"); server/notes.go checks it.
		bookmarks := core.NewBaseCollection("bookmarks", "sm_bookmarks")
		bookmarks.Fields.Add(
			&core.RelationField{Name: "user", CollectionId: "_pb_users_auth_", Required: true, MaxSelect: 1, CascadeDelete: true},
			&core.TextField{Name: "target", Required: true, Max: 300},
			&core.AutodateField{Name: "created", OnCreate: true},
		)
		own := types.Pointer(`user = @request.auth.id`)
		bookmarks.ListRule, bookmarks.ViewRule, bookmarks.DeleteRule = own, own, own
		bookmarks.CreateRule = types.Pointer(`@request.auth.id != "" && @request.body.user = @request.auth.id`)
		bookmarks.AddIndex("idx_bookmarks", true, "user, target", "")
		return app.Save(bookmarks)
	}, func(app core.App) error {
		if c, err := app.FindCollectionByNameOrId("bookmarks"); err == nil {
			if err := app.Delete(c); err != nil {
				return err
			}
		}
		media, err := app.FindCollectionByNameOrId("media")
		if err != nil {
			return err
		}
		media.Fields.RemoveByName("alt")
		if err := app.Save(media); err != nil {
			return err
		}
		notes, err := app.FindCollectionByNameOrId("notes")
		if err != nil {
			return err
		}
		notes.Fields.GetByName("kind").(*core.SelectField).Values = []string{"story", "poem", "memory"}
		notes.Fields.RemoveByName("attribution")
		notes.Fields.RemoveByName("signature")
		notes.CreateRule = types.Pointer(noteCreateRule4)
		return app.Save(notes)
	})
}
