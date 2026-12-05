package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
	"github.com/pocketbase/pocketbase/tools/types"
)

// Legal pages (issue #91): the privacy notice and the terms, in markdown, written by admins. The web shows each one
// at /<slug>. Anyone reads them; only admins write them; the author lives in server/faqs.go, as in the FAQs. Seeded
// with a placeholder body until LabNL delivers the text: no legal content is invented here.

var seedLegalPages = []struct{ slug, title string }{
	{"aviso-de-privacidad", "Aviso de privacidad"},
	{"terminos-y-condiciones", "Términos y condiciones"},
}

const seedLegalBody = "Este texto está por publicarse. Mientras tanto, escríbenos si tienes alguna duda."

func init() {
	m.Register(func(app core.App) error {
		admin := types.Pointer(`@request.auth.role = "admin"`)

		pages := core.NewBaseCollection("legal_pages", "sm_legal_pages")
		pages.Fields.Add(
			&core.TextField{Name: "slug", Required: true, Max: 100, Pattern: "^[a-z0-9-]+$"},
			&core.TextField{Name: "title", Required: true, Max: 120},
			&core.TextField{Name: "body", Max: 100000},
			&core.RelationField{Name: "author", CollectionId: "_pb_users_auth_", MaxSelect: 1},
			&core.AutodateField{Name: "created", OnCreate: true},
			&core.AutodateField{Name: "updated", OnCreate: true, OnUpdate: true},
		)
		pages.ListRule, pages.ViewRule = types.Pointer(""), types.Pointer("")
		pages.CreateRule, pages.UpdateRule, pages.DeleteRule = admin, admin, admin
		pages.AddIndex("idx_legal_pages_slug", true, "slug", "")
		if err := app.Save(pages); err != nil {
			return err
		}
		for _, p := range seedLegalPages {
			r := core.NewRecord(pages)
			r.Set("slug", p.slug)
			r.Set("title", p.title)
			r.Set("body", seedLegalBody)
			if err := app.Save(r); err != nil {
				return err
			}
		}
		return nil
	}, func(app core.App) error {
		c, err := app.FindCollectionByNameOrId("legal_pages")
		if err != nil {
			return err
		}
		return app.Delete(c)
	})
}
