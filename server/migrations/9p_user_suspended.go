package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
	"github.com/pocketbase/pocketbase/tools/types"
)

// An admin can suspend a person (PRD-25): suspended = true and the authRule refuses every login (password, OAuth2,
// OTP, auth-refresh); the save hook rotates the tokenKey so open sessions end. Hidden like role: only the person and
// admins see it, and only admins change it (admin.go). false = active, so existing users need no backfill.
func init() {
	m.Register(func(app core.App) error {
		users, err := app.FindCollectionByNameOrId("users")
		if err != nil {
			return err
		}
		suspended := &core.BoolField{Name: "suspended"}
		suspended.SetHidden(true)
		users.Fields.Add(suspended)
		users.AuthRule = types.Pointer(`deleted = false && suspended = false`)
		return app.Save(users)
	}, func(app core.App) error {
		users, err := app.FindCollectionByNameOrId("users")
		if err != nil {
			return err
		}
		users.Fields.RemoveByName("suspended")
		users.AuthRule = types.Pointer(`deleted = false`)
		return app.Save(users)
	})
}
