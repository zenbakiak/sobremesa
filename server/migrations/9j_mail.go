package migrations

import (
	"strings"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
	"github.com/pocketbase/pocketbase/tools/types"
)

// Emails (PRD-20).
//   - mail_settings: one record with the active layout; only admins read and change it (no one creates or deletes it).
//   - users.email_notifications (hidden: shown to the person and admins by ../profiles.go; only the person changes it),
//     on for everyone; users.likes_notified_at (hidden), up to when the hearts digest already told the person;
//     users.deleted, an account cancelled and anonymized (../account.go): public, so the web drops the profile link;
//     it can no longer log in (authRule).
//   - likes.created, when the heart was given (the digest reads it; older hearts stay empty and are never mailed).
//   - Creating recipes and notes needs a verified email. Existing accounts are marked verified (OAuth ones already
//     are, PocketBase verifies them when the provider's email matches).
const verifiedOnly = `@request.auth.verified = true && (`

func init() {
	m.Register(func(app core.App) error {
		admin := types.Pointer(`@request.auth.role = "admin"`)
		settings := core.NewBaseCollection("mail_settings", "sm_mail_settings")
		settings.Fields.Add(
			&core.SelectField{Name: "template", Required: true, Values: []string{"cenefa", "mosaico", "carta"}, MaxSelect: 1},
			&core.AutodateField{Name: "created", OnCreate: true},
			&core.AutodateField{Name: "updated", OnCreate: true, OnUpdate: true},
		)
		settings.ListRule, settings.ViewRule, settings.UpdateRule = admin, admin, admin
		if err := app.Save(settings); err != nil {
			return err
		}
		active := core.NewRecord(settings)
		active.Set("template", "cenefa")
		if err := app.Save(active); err != nil {
			return err
		}

		users, err := app.FindCollectionByNameOrId("users")
		if err != nil {
			return err
		}
		notify := &core.BoolField{Name: "email_notifications"}
		notify.SetHidden(true)
		notified := &core.DateField{Name: "likes_notified_at"}
		notified.SetHidden(true)
		users.Fields.Add(notify, notified, &core.BoolField{Name: "deleted"})
		users.AuthRule = types.Pointer(`deleted = false`)
		if err := app.Save(users); err != nil {
			return err
		}
		if _, err := app.DB().Update("users", dbx.Params{"email_notifications": true, "verified": true}, nil).Execute(); err != nil {
			return err
		}

		likes, err := app.FindCollectionByNameOrId("likes")
		if err != nil {
			return err
		}
		likes.Fields.Add(&core.AutodateField{Name: "created", OnCreate: true})
		if err := app.Save(likes); err != nil {
			return err
		}

		for _, name := range []string{"recipes", "notes"} {
			c, err := app.FindCollectionByNameOrId(name)
			if err != nil {
				return err
			}
			c.CreateRule = types.Pointer(verifiedOnly + *c.CreateRule + `)`)
			if err := app.Save(c); err != nil {
				return err
			}
		}
		return nil
	}, func(app core.App) error {
		for _, name := range []string{"recipes", "notes"} {
			c, err := app.FindCollectionByNameOrId(name)
			if err != nil {
				return err
			}
			c.CreateRule = types.Pointer(strings.TrimSuffix(strings.TrimPrefix(*c.CreateRule, verifiedOnly), `)`))
			if err := app.Save(c); err != nil {
				return err
			}
		}
		likes, err := app.FindCollectionByNameOrId("likes")
		if err != nil {
			return err
		}
		likes.Fields.RemoveByName("created")
		if err := app.Save(likes); err != nil {
			return err
		}
		users, err := app.FindCollectionByNameOrId("users")
		if err != nil {
			return err
		}
		for _, f := range []string{"email_notifications", "likes_notified_at", "deleted"} {
			users.Fields.RemoveByName(f)
		}
		users.AuthRule = types.Pointer("")
		if err := app.Save(users); err != nil {
			return err
		}
		settings, err := app.FindCollectionByNameOrId("mail_settings")
		if err != nil {
			return err
		}
		return app.Delete(settings)
	})
}
