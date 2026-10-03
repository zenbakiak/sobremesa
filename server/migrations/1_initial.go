// Package migrations holds the Sobremesa schema. PocketBase runs them in order on start.
// Later changes go in new numbered files (2_xxx.go); never edit an applied migration.
package migrations

import (
	_ "embed"
	"encoding/json"

	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
	"github.com/pocketbase/pocketbase/tools/types"
)

//go:embed collections.json
var collectionsJSON []byte

//go:embed seed_taxonomy.json
var seedJSON []byte

func init() {
	m.Register(func(app core.App) error {
		if err := extendUsers(app); err != nil {
			return err
		}
		if err := app.ImportCollectionsByMarshaledJSON(collectionsJSON, false); err != nil {
			return err
		}
		// Full-text index, kept in sync by the recipe hooks (see ../search.go).
		if _, err := app.DB().NewQuery(`CREATE VIRTUAL TABLE recipes_fts USING fts5(
			recipe_id UNINDEXED, title, body, tokenize = 'unicode61 remove_diacritics 2')`).Execute(); err != nil {
			return err
		}
		return seed(app)
	}, func(app core.App) error {
		app.DB().NewQuery("DROP TABLE IF EXISTS recipes_fts").Execute()
		for _, name := range []string{"recipe_index", "imports", "notes", "recipes", "ingredients", "terms", "taxonomies"} {
			if c, err := app.FindCollectionByNameOrId(name); err == nil {
				if err := app.Delete(c); err != nil {
					return err
				}
			}
		}
		return nil
	})
}

// extendUsers adds the role and the public profile fields to the built-in users collection.
func extendUsers(app core.App) error {
	users, err := app.FindCollectionByNameOrId("users")
	if err != nil {
		return err
	}
	users.Fields.Add(
		&core.SelectField{Name: "role", Values: []string{"reader", "author", "editor", "admin"}, MaxSelect: 1},
		&core.TextField{Name: "bio", Max: 2000},
		&core.TextField{Name: "locale", Max: 10},
	)
	// Public profiles (name, avatar, bio); email stays hidden unless emailVisibility.
	users.ListRule = types.Pointer("")
	users.ViewRule = types.Pointer("")
	users.UpdateRule = types.Pointer(`id = @request.auth.id || @request.auth.role = "admin"`)
	users.DeleteRule = types.Pointer(`id = @request.auth.id || @request.auth.role = "admin"`)
	return app.Save(users)
}

type seedFile struct {
	Taxonomies []struct {
		Key, Es, En string
		Multiple    bool
		Terms       [][]any // [key, es, en, parentKey?, meta?]
	}
	Ingredients [][]any // [key, es, en, categoryKey, aliases]
}

func seed(app core.App) error {
	var s seedFile
	if err := json.Unmarshal(seedJSON, &s); err != nil {
		return err
	}
	taxCol, _ := app.FindCollectionByNameOrId("taxonomies")
	termCol, _ := app.FindCollectionByNameOrId("terms")
	ingCol, _ := app.FindCollectionByNameOrId("ingredients")
	categories := map[string]string{}

	for i, t := range s.Taxonomies {
		tax := core.NewRecord(taxCol)
		tax.Load(map[string]any{"key": t.Key, "name": map[string]string{"es": t.Es, "en": t.En}, "multiple": t.Multiple, "sort": i})
		if err := app.Save(tax); err != nil {
			return err
		}
		ids := map[string]string{}
		for j, row := range t.Terms {
			term := core.NewRecord(termCol)
			term.Load(map[string]any{
				"taxonomy": tax.Id, "key": row[0], "name": map[string]any{"es": row[1], "en": row[2]},
				"sort": j, "active": true,
			})
			if len(row) > 3 && row[3] != nil {
				term.Set("parent", ids[row[3].(string)])
			}
			if len(row) > 4 {
				term.Set("meta", row[4])
			}
			if err := app.Save(term); err != nil {
				return err
			}
			ids[row[0].(string)] = term.Id
		}
		if t.Key == "ingredient_category" {
			categories = ids
		}
	}

	for _, row := range s.Ingredients {
		ing := core.NewRecord(ingCol)
		ing.Load(map[string]any{
			"key": row[0], "name": map[string]any{"es": row[1], "en": row[2]},
			"category": categories[row[3].(string)], "aliases": row[4],
		})
		if err := app.Save(ing); err != nil {
			return err
		}
	}
	return nil
}
