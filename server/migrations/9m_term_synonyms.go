package migrations

import (
	"slices"

	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
)

// Search reads a query word as a classification value when it names an active term or one of its synonyms
// (terms.meta.synonyms, an array of strings; see ../search.go). These seed a few for natural queries such as
// "algo para este frío"; admins add more from the taxonomy editor. The rest of meta is kept, synonyms already there
// are not repeated and a missing term is skipped, so it is idempotent. Down is a no-op: synonyms added later by
// admins can't be told apart from these.
var termSynonyms = []struct {
	taxonomy, key string
	synonyms      []string
}{
	{"season", "winter", []string{"frío", "invernal", "helada", "nieve"}},
	{"season", "summer", []string{"calor", "caluroso", "refrescante"}},
	{"season", "fall", []string{"otoñal"}},
	{"season", "spring", []string{"primaveral"}},
	{"dish_type", "soup", []string{"caldo", "caldito", "calientito", "consomé"}},
	{"dish_type", "dessert", []string{"dulce"}},
	{"dish_type", "beverage", []string{"agua fresca", "atole"}},
	{"meal", "breakfast", []string{"almuerzo", "desayunar"}},
	{"diet", "vegetarian", []string{"vegetariano", "sin carne"}},
	{"occasion", "family_gathering", []string{"familia", "familiar"}},
}

func init() {
	m.Register(func(app core.App) error {
		for _, s := range termSynonyms {
			term, err := app.FindFirstRecordByFilter("terms", "taxonomy.key = {:tax} && key = {:key}",
				map[string]any{"tax": s.taxonomy, "key": s.key})
			if err != nil {
				continue // renamed or deleted by an admin
			}
			meta := map[string]any{}
			term.UnmarshalJSONField("meta", &meta)
			if meta == nil {
				meta = map[string]any{}
			}
			var synonyms []string
			if list, ok := meta["synonyms"].([]any); ok {
				for _, x := range list {
					if str, ok := x.(string); ok {
						synonyms = append(synonyms, str)
					}
				}
			}
			for _, syn := range s.synonyms {
				if !slices.Contains(synonyms, syn) {
					synonyms = append(synonyms, syn)
				}
			}
			meta["synonyms"] = synonyms
			term.Set("meta", meta)
			if err := app.Save(term); err != nil {
				return err
			}
		}
		return nil
	}, nil)
}
