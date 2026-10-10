package nutrition

import (
	"encoding/json"

	"github.com/pocketbase/pocketbase/core"
)

// LoadIngredients reads the catalog entries referenced by the lines.
func LoadIngredients(app core.App, lines []Line) (map[string]Ingredient, error) {
	ids := []string{}
	for _, l := range lines {
		if l.Ingredient != "" {
			ids = append(ids, l.Ingredient)
		}
	}
	out := map[string]Ingredient{}
	if len(ids) == 0 {
		return out, nil
	}
	recs, err := app.FindRecordsByIds("ingredients", ids)
	if err != nil {
		return nil, err
	}
	for _, r := range recs {
		var ing Ingredient
		r.UnmarshalJSONField("nutrients", &ing.Nutrients)
		r.UnmarshalJSONField("units", &ing.Units)
		out[r.Id] = ing
	}
	return out, nil
}

// Apply sets recipes.nutrition on r (not saved). Automatic estimates are recomputed. Manual ones
// (nutrition_manual) keep the per-serving values the person typed; weight and coverage still follow
// the current ingredients, so per 100 g is rescaled from them.
func Apply(app core.App, r *core.Record) error {
	servings := r.GetInt("servings")
	var lines []Line
	r.UnmarshalJSONField("ingredient_lines", &lines)
	catalog, err := LoadIngredients(app, lines)
	if err != nil {
		return err
	}
	auto := Compute(lines, catalog, servings)
	if r.GetBool("nutrition_manual") {
		var typed Facts
		r.UnmarshalJSONField("nutrition", &typed)
		auto.PerServing = typed.PerServing
		auto = Rescale(auto, servings)
	}
	r.Set("nutrition", auto)
	return nil
}

// LinkLines fills the ingredient of lines saved without one, by matching their text against the
// catalog. Returns whether anything changed. Used to backfill recipes created before the catalog grew.
func LinkLines(r *core.Record, m *Matcher) bool {
	var raw []map[string]any
	if err := r.UnmarshalJSONField("ingredient_lines", &raw); err != nil {
		return false
	}
	changed := false
	ids := r.GetStringSlice("ingredients")
	for _, l := range raw {
		if id, _ := l["ingredient"].(string); id != "" {
			continue
		}
		text, _ := l["text"].(string)
		if id := m.Match(text); id != "" {
			l["ingredient"] = id
			changed = true
			ids = append(ids, id)
		}
	}
	if changed {
		b, _ := json.Marshal(raw)
		r.Set("ingredient_lines", json.RawMessage(b))
		r.Set("ingredients", ids)
	}
	return changed
}

// CatalogMatcher builds a Matcher over every ingredient's key, Spanish name and aliases.
func CatalogMatcher(app core.App) (*Matcher, error) {
	recs, err := app.FindAllRecords("ingredients")
	if err != nil {
		return nil, err
	}
	names := map[string][]string{}
	for _, r := range recs {
		var name map[string]string
		var aliases []string
		r.UnmarshalJSONField("name", &name)
		r.UnmarshalJSONField("aliases", &aliases)
		names[r.Id] = append([]string{r.GetString("key"), name["es"]}, aliases...)
	}
	return NewMatcher(names), nil
}
