package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
	"github.com/pocketbase/pocketbase/tools/types"
)

// Frequently asked questions (PRD-16): categories (the anchors of the page) and their questions, with a markdown
// answer, in `order`. Anyone reads the categories and the active questions; only admins write them. The author,
// the default of `active`, the generated slug and the refusal to delete a category with questions live in
// server/faqs.go. The starting content is seeded by 9f_seed_faqs.
func init() {
	m.Register(func(app core.App) error {
		read := types.Pointer(`active = true || @request.auth.role = "admin"`)
		admin := types.Pointer(`@request.auth.role = "admin"`)

		categories := core.NewBaseCollection("faq_categories", "sm_faq_categories")
		categories.Fields.Add(
			&core.TextField{Name: "name", Required: true, Max: 80},
			&core.TextField{Name: "nav_label", Max: 40},
			&core.TextField{Name: "slug", Required: true, Max: 100},
			&core.NumberField{Name: "order", OnlyInt: true},
			&core.RelationField{Name: "author", CollectionId: "_pb_users_auth_", MaxSelect: 1},
			&core.AutodateField{Name: "created", OnCreate: true},
			&core.AutodateField{Name: "updated", OnCreate: true, OnUpdate: true},
		)
		categories.ListRule, categories.ViewRule = types.Pointer(""), types.Pointer("")
		categories.CreateRule, categories.UpdateRule, categories.DeleteRule = admin, admin, admin
		categories.AddIndex("idx_faq_categories_slug", true, "slug", "")
		categories.AddIndex("idx_faq_categories_order", false, "`order`", "")
		if err := app.Save(categories); err != nil {
			return err
		}

		faqs := core.NewBaseCollection("faqs", "sm_faqs")
		faqs.Fields.Add(
			&core.TextField{Name: "question", Required: true, Max: 200},
			&core.TextField{Name: "answer", Required: true, Max: 5000},
			// No cascade: deleting a category that still has questions is refused (server/faqs.go).
			&core.RelationField{Name: "category", CollectionId: categories.Id, Required: true, MaxSelect: 1},
			&core.NumberField{Name: "order", OnlyInt: true},
			&core.BoolField{Name: "active"},
			&core.RelationField{Name: "author", CollectionId: "_pb_users_auth_", MaxSelect: 1},
			&core.AutodateField{Name: "created", OnCreate: true},
			&core.AutodateField{Name: "updated", OnCreate: true, OnUpdate: true},
		)
		faqs.ListRule, faqs.ViewRule = read, read
		faqs.CreateRule, faqs.UpdateRule, faqs.DeleteRule = admin, admin, admin
		faqs.AddIndex("idx_faqs_category_order", false, "category, `order`", "")
		return app.Save(faqs)
	}, func(app core.App) error {
		for _, name := range []string{"faqs", "faq_categories"} {
			c, err := app.FindCollectionByNameOrId(name)
			if err != nil {
				return err
			}
			if err := app.Delete(c); err != nil {
				return err
			}
		}
		return nil
	})
}
