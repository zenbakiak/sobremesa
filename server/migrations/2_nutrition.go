package migrations

import (
	_ "embed"
	"encoding/json"
	"slices"
	"strconv"

	"github.com/labnl/sobremesa/server/nutrition"
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
)

// seed_nutrition.json: per-100 g values from USDA FoodData Central (SR Legacy, public domain; fdc_id
// recorded per ingredient) and grams per household unit (USDA portions where available).
//
//go:embed seed_nutrition.json
var nutritionJSON []byte

type nutritionSeed struct {
	Key       string              `json:"key"`
	FdcId     *int                `json:"fdc_id"`
	Usda      string              `json:"usda"`
	Name      map[string]string   `json:"name"`
	Category  string              `json:"category"`
	Aliases   []string            `json:"aliases"`
	Nutrients map[string]*float64 `json:"nutrients"`
	Units     map[string]float64  `json:"units"`
}

func init() {
	m.Register(func(app core.App) error {
		ingredients, err := app.FindCollectionByNameOrId("ingredients")
		if err != nil {
			return err
		}
		ingredients.Fields.Add(
			&core.JSONField{Name: "nutrients", MaxSize: 5000}, // per 100 g: kcal, protein, carbs, sugars, fat, sat_fat, fiber, sodium_mg
			&core.JSONField{Name: "units", MaxSize: 5000},     // grams per household unit
			&core.TextField{Name: "nutrition_source", Max: 300},
			&core.AutodateField{Name: "updated", OnCreate: true, OnUpdate: true},
		)
		if err := app.Save(ingredients); err != nil {
			return err
		}
		recipes, err := app.FindCollectionByNameOrId("recipes")
		if err != nil {
			return err
		}
		recipes.Fields.Add(
			&core.JSONField{Name: "nutrition", MaxSize: 20000},
			&core.BoolField{Name: "nutrition_manual"},
		)
		if err := app.Save(recipes); err != nil {
			return err
		}

		if err := seedNutrition(app, ingredients); err != nil {
			return err
		}
		return backfillRecipes(app)
	}, func(app core.App) error {
		for name, fields := range map[string][]string{
			"ingredients": {"nutrients", "units", "nutrition_source", "updated"},
			"recipes":     {"nutrition", "nutrition_manual"},
		} {
			c, err := app.FindCollectionByNameOrId(name)
			if err != nil {
				return err
			}
			for _, f := range fields {
				c.Fields.RemoveByName(f)
			}
			if err := app.Save(c); err != nil {
				return err
			}
		}
		return nil
	})
}

// seedNutrition fills the catalog: updates existing ingredients, creates the missing ones.
func seedNutrition(app core.App, col *core.Collection) error {
	var seeds []nutritionSeed
	if err := json.Unmarshal(nutritionJSON, &seeds); err != nil {
		return err
	}
	categories := map[string]string{}
	if terms, err := app.FindRecordsByFilter("terms", `taxonomy.key = "ingredient_category"`, "", 0, 0); err == nil {
		for _, t := range terms {
			categories[t.GetString("key")] = t.Id
		}
	}
	for _, s := range seeds {
		r, err := app.FindFirstRecordByData("ingredients", "key", s.Key)
		if err != nil {
			r = core.NewRecord(col)
			r.Set("key", s.Key)
			r.Set("name", s.Name)
			r.Set("category", categories[s.Category])
		}
		var aliases []string
		r.UnmarshalJSONField("aliases", &aliases)
		for _, a := range s.Aliases {
			if !slices.Contains(aliases, a) {
				aliases = append(aliases, a)
			}
		}
		source := s.Usda
		if s.FdcId != nil {
			source = "USDA FoodData Central #" + strconv.Itoa(*s.FdcId) + " — " + s.Usda
		}
		r.Set("aliases", aliases)
		r.Set("nutrients", s.Nutrients)
		r.Set("units", s.Units)
		r.Set("nutrition_source", source)
		if err := app.Save(r); err != nil {
			return err
		}
	}
	return nil
}

// backfillRecipes links unlinked ingredient lines to the (now larger) catalog and computes nutrition.
func backfillRecipes(app core.App) error {
	matcher, err := nutrition.CatalogMatcher(app)
	if err != nil {
		return err
	}
	recipes, err := app.FindAllRecords("recipes")
	if err != nil {
		return err
	}
	for _, r := range recipes {
		nutrition.LinkLines(r, matcher)
		if err := nutrition.Apply(app, r); err != nil {
			return err
		}
		if err := app.Save(r); err != nil {
			return err
		}
	}
	return nil
}
