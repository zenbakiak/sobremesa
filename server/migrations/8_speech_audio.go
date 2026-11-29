package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
	"github.com/pocketbase/pocketbase/tools/types"
)

// Pre-generated voice (PRD-09): the worker turns each section a published recipe or note reads aloud into
// an MP3 (speech_audio, one row per section) and clears speech_pending, which the server sets on publishing
// and on changes to what is read (speech.go). Only superusers (the worker) write the audios.
func init() {
	m.Register(func(app core.App) error {
		for _, name := range []string{"recipes", "notes"} {
			c, err := app.FindCollectionByNameOrId(name)
			if err != nil {
				return err
			}
			c.Fields.Add(&core.BoolField{Name: "speech_pending"})
			if err := app.Save(c); err != nil {
				return err
			}
		}

		audio := core.NewBaseCollection("speech_audio", "sm_speech_audio")
		audio.Fields.Add(
			&core.RelationField{Name: "recipe", CollectionId: "sm_recipes", MaxSelect: 1, CascadeDelete: true},
			&core.RelationField{Name: "note", CollectionId: "sm_notes", MaxSelect: 1, CascadeDelete: true},
			&core.TextField{Name: "section", Required: true, Max: 100},
			&core.TextField{Name: "hash", Required: true, Max: 100},
			&core.TextField{Name: "voice", Required: true, Max: 100},
			&core.FileField{Name: "audio", Required: true, MaxSelect: 1, MaxSize: 5 << 20, MimeTypes: []string{"audio/mpeg"}},
			&core.NumberField{Name: "duration_ms", OnlyInt: true, Min: types.Pointer(0.0)},
			&core.AutodateField{Name: "created", OnCreate: true},
			&core.AutodateField{Name: "updated", OnCreate: true, OnUpdate: true},
		)
		visible := `recipe.status = "published" || note.status = "published"`
		audio.ListRule, audio.ViewRule = types.Pointer(visible), types.Pointer(visible)
		audio.AddIndex("idx_speech_audio_section", true, "recipe, note, section", "")
		return app.Save(audio)
	}, func(app core.App) error {
		if c, err := app.FindCollectionByNameOrId("speech_audio"); err == nil {
			if err := app.Delete(c); err != nil {
				return err
			}
		}
		for _, name := range []string{"recipes", "notes"} {
			c, err := app.FindCollectionByNameOrId(name)
			if err != nil {
				return err
			}
			c.Fields.RemoveByName("speech_pending")
			if err := app.Save(c); err != nil {
				return err
			}
		}
		return nil
	})
}
