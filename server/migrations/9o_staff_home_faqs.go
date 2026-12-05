package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
	"github.com/pocketbase/pocketbase/tools/types"
)

// PRD-24: moderators (role editor) manage the home's hero slides and the FAQs like admins do. Anyone still reads
// the active slides and questions; editors now also see the inactive ones they edit. Legal pages, taxonomies and
// mail settings stay admin only. Down goes back to admin only.
func init() {
	m.Register(func(app core.App) error {
		return setStaffRules(app, `@request.auth.role = "editor" || @request.auth.role = "admin"`)
	}, func(app core.App) error {
		return setStaffRules(app, `@request.auth.role = "admin"`)
	})
}

// setStaffRules gives `staff` the writes of hero_slides, faq_categories and faqs, and the reading of inactive ones.
func setStaffRules(app core.App, staff string) error {
	for _, name := range []string{"hero_slides", "faq_categories", "faqs"} {
		c, err := app.FindCollectionByNameOrId(name)
		if err != nil {
			return err
		}
		if name != "faq_categories" { // categories have no `active`: everyone reads them all
			read := types.Pointer(`active = true || ` + staff)
			c.ListRule, c.ViewRule = read, read
		}
		write := types.Pointer(staff)
		c.CreateRule, c.UpdateRule, c.DeleteRule = write, write, write
		if err := app.Save(c); err != nil {
			return err
		}
	}
	return nil
}
