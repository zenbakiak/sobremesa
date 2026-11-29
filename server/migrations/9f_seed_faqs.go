package migrations

import (
	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
)

// Starting content of the FAQ page (PRD-16), so it isn't born empty: the three categories of the design and two
// questions with a placeholder answer. Admins write the real answers from /plataforma/preguntas; this migration is
// never edited. Idempotent: a category whose slug exists, or a question already in its category, is left as is.

var seedFaqCategories = []struct {
	name, navLabel, slug string
	order                int
	faqs                 []string
}{
	{"Sobre el proyecto y el archivo", "Sobre el proyecto", "sobre-el-proyecto", 1, []string{
		"¿Qué es exactamente Sobremesa?",
		"¿Tiene algún costo utilizar la plataforma?",
	}},
	{"Recetas y memorias", "", "recetas-y-memorias", 2, nil},
	{"Privacidad en la mesa", "", "privacidad-en-la-mesa", 3, nil},
}

const seedFaqAnswer = "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et " +
	"dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea " +
	"commodo consequat."

func init() {
	m.Register(func(app core.App) error {
		return app.RunInTransaction(func(tx core.App) error {
			catCol, err := tx.FindCollectionByNameOrId("faq_categories")
			if err != nil {
				return err
			}
			faqCol, err := tx.FindCollectionByNameOrId("faqs")
			if err != nil {
				return err
			}
			for _, c := range seedFaqCategories {
				cat, err := tx.FindFirstRecordByData(catCol, "slug", c.slug)
				if err != nil {
					cat = core.NewRecord(catCol)
					cat.Set("name", c.name)
					cat.Set("nav_label", c.navLabel)
					cat.Set("slug", c.slug)
					cat.Set("order", c.order)
					if err := tx.Save(cat); err != nil {
						return err
					}
				}
				for i, q := range c.faqs {
					if n, _ := tx.CountRecords(faqCol, dbx.HashExp{"category": cat.Id, "question": q}); n > 0 {
						continue
					}
					faq := core.NewRecord(faqCol)
					faq.Set("question", q)
					faq.Set("answer", seedFaqAnswer)
					faq.Set("category", cat.Id)
					faq.Set("order", i+1)
					faq.Set("active", true)
					if err := tx.Save(faq); err != nil {
						return err
					}
				}
			}
			return nil
		})
	}, func(app core.App) error {
		// Deletes the seeded questions, then the seeded categories left without questions (one an admin filled
		// stays, since deleting it would break those questions).
		return app.RunInTransaction(func(tx core.App) error {
			for _, c := range seedFaqCategories {
				cat, err := tx.FindFirstRecordByData("faq_categories", "slug", c.slug)
				if err != nil {
					continue
				}
				for _, q := range c.faqs {
					list, err := tx.FindAllRecords("faqs", dbx.HashExp{"category": cat.Id, "question": q})
					if err != nil {
						return err
					}
					for _, f := range list {
						if err := tx.Delete(f); err != nil {
							return err
						}
					}
				}
				if n, err := tx.CountRecords("faqs", dbx.HashExp{"category": cat.Id}); err != nil {
					return err
				} else if n == 0 {
					if err := tx.Delete(cat); err != nil {
						return err
					}
				}
			}
			return nil
		})
	})
}
