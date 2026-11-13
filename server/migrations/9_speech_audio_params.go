package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
)

// The synthesis parameters each audio was made with (e.g. {"sentence_silence": 0.35}), exactly as passed to
// speechHash: with them and the voice, the web recomputes the hash from the current text.
func init() {
	m.Register(func(app core.App) error {
		audio, err := app.FindCollectionByNameOrId("speech_audio")
		if err != nil {
			return err
		}
		audio.Fields.Add(&core.JSONField{Name: "params", Required: true, MaxSize: 2000})
		return app.Save(audio)
	}, func(app core.App) error {
		audio, err := app.FindCollectionByNameOrId("speech_audio")
		if err != nil {
			return err
		}
		audio.Fields.RemoveByName("params")
		return app.Save(audio)
	})
}
