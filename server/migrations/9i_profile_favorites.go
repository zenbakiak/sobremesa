package migrations

import (
	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
)

// Public profile (PRD-17): users.show_favorites, whether the profile lists the recipes the person hearted.
// Existing accounts start with it on; new ones too unless they send it (hook in ../profiles.go).
// role and locale become hidden fields, so no one but a superuser can filter or sort by them (directly or through
// a relation such as author.role); API rules still read them. ../profiles.go shows them to the person and admins,
// and ../recipes.go applies the writes PocketBase drops for hidden fields.
func init() {
	m.Register(func(app core.App) error {
		users, err := app.FindCollectionByNameOrId("users")
		if err != nil {
			return err
		}
		users.Fields.Add(&core.BoolField{Name: "show_favorites"})
		setUsersPrivate(users, true)
		if err := app.Save(users); err != nil {
			return err
		}
		_, err = app.DB().Update("users", dbx.Params{"show_favorites": true}, nil).Execute()
		return err
	}, func(app core.App) error {
		users, err := app.FindCollectionByNameOrId("users")
		if err != nil {
			return err
		}
		users.Fields.RemoveByName("show_favorites")
		setUsersPrivate(users, false)
		return app.Save(users)
	})
}

func setUsersPrivate(users *core.Collection, hidden bool) {
	for _, name := range []string{"role", "locale"} {
		users.Fields.GetByName(name).SetHidden(hidden)
	}
}
