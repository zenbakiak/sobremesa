package main

import (
	"net/http"
	"slices"
	"sort"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

// GET /api/sobremesa/recipes/{id}/related?limit=3
// Published recipes like {id} (published too, else 404), for the band under a recipe.
// Score = cosine similarity of embeddings + 0.1 per shared region or occasion term;
// ties (and recipes with no score at all) go most recently published first.
//
//	{ items: [{id, collectionId, title, slug, cover, label: {key, name, color} | null}] }  // label = first active dish_type term, null if dish_type is hidden

type relatedLabel struct {
	Key   string            `json:"key"`
	Name  map[string]string `json:"name"`
	Color string            `json:"color"`
}

type relatedItem struct {
	Id           string        `json:"id"`
	CollectionId string        `json:"collectionId"`
	Title        string        `json:"title"`
	Slug         string        `json:"slug"`
	Cover        string        `json:"cover"`
	Label        *relatedLabel `json:"label"`
}

// relatedTermBoost is added to the score per term shared with the recipe in these taxonomies.
var relatedBoostTaxonomies = []string{"region", "occasion"}

const relatedTermBoost = 0.1

func relatedHandler(e *core.RequestEvent) error {
	app := e.App
	limit := min(12, max(1, atoiOr(e.Request.URL.Query().Get("limit"), 3)))
	recipe, err := app.FindRecordById("recipes", e.Request.PathValue("id"))
	if err != nil || recipe.GetString("status") != "published" {
		return e.NotFoundError("", err)
	}
	candidates, err := app.FindRecordsByFilter("recipes", `status = "published" && id != {:id}`, "-published_at", 0, 0,
		dbx.Params{"id": recipe.Id})
	if err != nil {
		return e.InternalServerError("", err)
	}

	taxKey, err := taxonomyKeys(app, append([]string{"dish_type"}, relatedBoostTaxonomies...))
	if err != nil {
		return e.InternalServerError("", err)
	}
	own, err := app.FindRecordsByIds("terms", recipe.GetStringSlice("terms"))
	if err != nil {
		return e.InternalServerError("", err)
	}
	boost := map[string]bool{}
	for _, t := range own {
		if slices.Contains(relatedBoostTaxonomies, taxKey[t.GetString("taxonomy")]) {
			boost[t.Id] = true
		}
	}

	vectors.load(app)
	score := map[string]float32{}
	for _, c := range candidates {
		s := vectors.similarity(recipe.Id, c.Id)
		for _, id := range c.GetStringSlice("terms") {
			if boost[id] {
				s += relatedTermBoost
			}
		}
		score[c.Id] = s
	}
	// Stable: candidates come newest first, so equal scores keep that order.
	sort.SliceStable(candidates, func(i, j int) bool { return score[candidates[i].Id] > score[candidates[j].Id] })
	candidates = candidates[:min(limit, len(candidates))]

	termIds := []string{}
	for _, c := range candidates {
		termIds = append(termIds, c.GetStringSlice("terms")...)
	}
	terms, err := app.FindRecordsByIds("terms", termIds)
	if err != nil {
		return e.InternalServerError("", err)
	}
	// No label from an inactive value or from a taxonomy hidden from the public web (taxonomies.hidden).
	hidden := map[string]bool{}
	for id := range taxKey {
		if tax, err := app.FindRecordById("taxonomies", id); err == nil && tax.GetBool("hidden") {
			hidden[id] = true
		}
	}
	dishTypes := map[string]*core.Record{}
	for _, t := range terms {
		if taxKey[t.GetString("taxonomy")] == "dish_type" && t.GetBool("active") && !hidden[t.GetString("taxonomy")] {
			dishTypes[t.Id] = t
		}
	}

	items := []relatedItem{}
	for _, c := range candidates {
		it := relatedItem{Id: c.Id, CollectionId: c.Collection().Id, Title: c.GetString("title"),
			Slug: c.GetString("slug"), Cover: c.GetString("cover")}
		for _, id := range c.GetStringSlice("terms") {
			if t, ok := dishTypes[id]; ok {
				it.Label = &relatedLabel{Key: t.GetString("key"), Color: t.GetString("color")}
				t.UnmarshalJSONField("name", &it.Label.Name)
				break
			}
		}
		items = append(items, it)
	}
	return e.JSON(http.StatusOK, map[string]any{"items": items})
}

// taxonomyKeys maps the ids of the given taxonomies to their keys.
func taxonomyKeys(app core.App, keys []string) (map[string]string, error) {
	out := map[string]string{}
	for _, k := range keys {
		t, err := app.FindFirstRecordByData("taxonomies", "key", k)
		if err != nil {
			return nil, err
		}
		out[t.Id] = k
	}
	return out, nil
}
