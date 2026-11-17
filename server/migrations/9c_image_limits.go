package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
)

// Named 9c_ (not 10_, as PRD-13 says): PocketBase orders migrations by file name as text, and "10_" sorts before "1_".
//
// No stored image over 2 MB (PRD-13): the web compresses photos before uploading, the server refuses what is still
// bigger. Recipe covers and avatars get a 2 MB field limit (superusers too); avatars stop taking GIF and SVG.
// Images in media are checked in server/notes.go (the field also takes 200 MB videos). Files already stored stay.
func init() {
	m.Register(func(app core.App) error {
		return setImageLimits(app, 2<<20, 2<<20, []string{"image/jpeg", "image/png", "image/webp"})
	}, func(app core.App) error {
		// 0: PocketBase's default for the avatar (5 MB).
		return setImageLimits(app, 10<<20, 0, []string{"image/jpeg", "image/png", "image/svg+xml", "image/gif", "image/webp"})
	})
}

func setImageLimits(app core.App, coverSize, avatarSize int64, avatarMimes []string) error {
	recipes, err := app.FindCollectionByNameOrId("recipes")
	if err != nil {
		return err
	}
	recipes.Fields.GetByName("cover").(*core.FileField).MaxSize = coverSize
	if err := app.Save(recipes); err != nil {
		return err
	}
	users, err := app.FindCollectionByNameOrId("users")
	if err != nil {
		return err
	}
	avatar := users.Fields.GetByName("avatar").(*core.FileField)
	avatar.MaxSize, avatar.MimeTypes = avatarSize, avatarMimes
	return app.Save(users)
}
