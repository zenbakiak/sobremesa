package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
	"github.com/pocketbase/pocketbase/tools/types"
)

// Home hero slides (PRD-14): a background image and a short markdown text, shown in `order`, each for `duration`
// ms, with the `preset` transition. Anyone reads the active ones; only admins write them. Defaults (preset fade,
// duration 5000, active true) and the author are set in server/hero_slides.go. Nothing is seeded.
func init() {
	m.Register(func(app core.App) error {
		slides := core.NewBaseCollection("hero_slides", "sm_hero_slides")
		slides.Fields.Add(
			// Same limits as recipe covers after 9c_image_limits.
			&core.FileField{Name: "background_image", Required: true, MaxSelect: 1, MaxSize: 2 << 20,
				MimeTypes: []string{"image/jpeg", "image/png", "image/webp"}, Thumbs: []string{"400x0"}},
			&core.TextField{Name: "content", Max: 5000},
			&core.SelectField{Name: "preset", Required: true, MaxSelect: 1, Values: []string{"fade", "slide-left", "slide-up", "zoom", "blur"}},
			&core.NumberField{Name: "duration", OnlyInt: true, Min: types.Pointer(1000.0)},
			&core.NumberField{Name: "order", OnlyInt: true},
			&core.BoolField{Name: "active"},
			&core.RelationField{Name: "author", CollectionId: "_pb_users_auth_", MaxSelect: 1},
			&core.AutodateField{Name: "created", OnCreate: true},
			&core.AutodateField{Name: "updated", OnCreate: true, OnUpdate: true},
		)
		read := types.Pointer(`active = true || @request.auth.role = "admin"`)
		admin := types.Pointer(`@request.auth.role = "admin"`)
		slides.ListRule, slides.ViewRule = read, read
		slides.CreateRule, slides.UpdateRule, slides.DeleteRule = admin, admin, admin
		slides.AddIndex("idx_hero_slides_order", false, "active, `order`", "")
		return app.Save(slides)
	}, func(app core.App) error {
		slides, err := app.FindCollectionByNameOrId("hero_slides")
		if err != nil {
			return err
		}
		return app.Delete(slides)
	})
}
