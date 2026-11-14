package main

import (
	"net/http"
	"slices"
	"sort"

	"github.com/pocketbase/pocketbase/core"
)

// GET /api/sobremesa/graph?limit=300
// Published recipes linked to their classification terms (and ingredients), plus each recipe's
// nearest neighbours by content. The web draws it with d3-force (apps/web/app/grafo).
//
//	{ taxonomies: [{key, name}],            // colour order; "ingredient" is a pseudo-taxonomy
//	  terms:      [{id, key, name, taxonomy, parent}],
//	  recipes:    [{id, title, slug, terms: [termIds], memories}], // memories = published notes
//	  links:      [{source, target, s}] }   // recipe ↔ recipe, s = cosine similarity

type graphTerm struct {
	Id       string            `json:"id"`
	Key      string            `json:"key"`
	Name     map[string]string `json:"name"`
	Taxonomy string            `json:"taxonomy"`
	Parent   string            `json:"parent,omitempty"`
}

type graphRecipe struct {
	Id       string   `json:"id"`
	Title    string   `json:"title"`
	Slug     string   `json:"slug"`
	Terms    []string `json:"terms"`
	Memories int      `json:"memories"`
}

type simLink struct {
	Source string  `json:"source"`
	Target string  `json:"target"`
	S      float32 `json:"s"`
}

// graphNeighbors links each id to its k most similar ids (similarity ≥ minSim), each pair once.
func (x *vectorIndex) graphNeighbors(ids []string, k int, minSim float32) []simLink {
	x.mu.RLock()
	defer x.mu.RUnlock()
	seen := map[[2]string]bool{}
	links := []simLink{}
	for _, a := range ids {
		va, ok := x.v[a]
		if !ok {
			continue
		}
		var hits []simLink
		for _, b := range ids {
			vb, ok := x.v[b]
			if b == a || !ok || len(vb) != len(va) {
				continue
			}
			if s := dot(va, vb); s >= minSim {
				hits = append(hits, simLink{a, b, s})
			}
		}
		sort.Slice(hits, func(i, j int) bool { return hits[i].S > hits[j].S })
		for _, h := range hits[:min(k, len(hits))] {
			pair := [2]string{min(h.Source, h.Target), max(h.Source, h.Target)}
			if !seen[pair] {
				seen[pair] = true
				h.Source, h.Target, h.S = pair[0], pair[1], float32(int(h.S*1000))/1000
				links = append(links, h)
			}
		}
	}
	return links
}

// similarity is the cosine similarity of two recipes' embeddings; 0 if either has none.
func (x *vectorIndex) similarity(a, b string) float32 {
	x.mu.RLock()
	defer x.mu.RUnlock()
	va, okA := x.v[a]
	vb, okB := x.v[b]
	if !okA || !okB || len(va) != len(vb) {
		return 0
	}
	return dot(va, vb)
}

// dot of two normalized vectors of the same length = their cosine similarity.
func dot(a, b []float32) float32 {
	var s float32
	for i := range a {
		s += a[i] * b[i]
	}
	return s
}

// graphMinSimilarity is stricter than search: recipe texts share a lot of vocabulary, so most pairs
// score high. Raise it if every recipe ends up linked to every other.
var graphMinSimilarity = float32(envFloat("GRAPH_MIN_SIMILARITY", 0.75))

func graphHandler(e *core.RequestEvent) error {
	app := e.App
	limit := min(600, max(1, atoiOr(e.Request.URL.Query().Get("limit"), 300)))
	recipes, err := app.FindRecordsByFilter("recipes", `status = "published"`, "-published_at", limit, 0)
	if err != nil {
		return e.InternalServerError("", err)
	}

	taxRecords, err := app.FindRecordsByFilter("taxonomies", `key != "ingredient_category"`, "sort", 0, 0)
	if err != nil {
		return e.InternalServerError("", err)
	}
	taxKey := map[string]string{}
	taxonomies := []map[string]any{}
	for _, t := range taxRecords {
		var name map[string]string
		t.UnmarshalJSONField("name", &name)
		taxKey[t.Id] = t.GetString("key")
		taxonomies = append(taxonomies, map[string]any{"key": t.GetString("key"), "name": name})
	}
	taxonomies = append(taxonomies, map[string]any{"key": "ingredient", "name": map[string]string{"es": "Ingredientes", "en": "Ingredients"}})

	// Published notes per recipe, in one grouped query.
	var counts []struct {
		Recipe string `db:"recipe"`
		N      int    `db:"n"`
	}
	if err := app.DB().NewQuery(`SELECT recipe, COUNT(*) AS n FROM notes WHERE status = 'published' AND recipe != '' GROUP BY recipe`).
		All(&counts); err != nil {
		return e.InternalServerError("", err)
	}
	memories := map[string]int{}
	for _, c := range counts {
		memories[c.Recipe] = c.N
	}

	// Terms and ingredients used by the recipes, plus term ancestors (region hierarchy).
	out := []graphRecipe{}
	termIds, ingIds := []string{}, []string{}
	for _, r := range recipes {
		gr := graphRecipe{Id: r.Id, Title: r.GetString("title"), Slug: r.GetString("slug"), Memories: memories[r.Id]}
		for _, id := range r.GetStringSlice("terms") {
			gr.Terms = append(gr.Terms, id)
			if !slices.Contains(termIds, id) {
				termIds = append(termIds, id)
			}
		}
		for _, id := range r.GetStringSlice("ingredients") {
			gr.Terms = append(gr.Terms, "ing:"+id)
			if !slices.Contains(ingIds, id) {
				ingIds = append(ingIds, id)
			}
		}
		out = append(out, gr)
	}

	terms := []graphTerm{}
	for pending := termIds; len(pending) > 0; {
		found, err := app.FindRecordsByIds("terms", pending)
		if err != nil {
			return e.InternalServerError("", err)
		}
		pending = nil
		for _, t := range found {
			tax, ok := taxKey[t.GetString("taxonomy")]
			if !ok {
				continue
			}
			gt := graphTerm{Id: t.Id, Key: t.GetString("key"), Taxonomy: tax, Parent: t.GetString("parent")}
			t.UnmarshalJSONField("name", &gt.Name)
			terms = append(terms, gt)
			if gt.Parent != "" && !slices.Contains(termIds, gt.Parent) {
				termIds = append(termIds, gt.Parent)
				pending = append(pending, gt.Parent)
			}
		}
	}
	ings, err := app.FindRecordsByIds("ingredients", ingIds)
	if err != nil {
		return e.InternalServerError("", err)
	}
	for _, i := range ings {
		gt := graphTerm{Id: "ing:" + i.Id, Key: i.GetString("key"), Taxonomy: "ingredient"}
		i.UnmarshalJSONField("name", &gt.Name)
		terms = append(terms, gt)
	}

	ids := make([]string, len(recipes))
	for i, r := range recipes {
		ids[i] = r.Id
	}
	vectors.load(app)
	return e.JSON(http.StatusOK, map[string]any{
		"taxonomies": taxonomies,
		"terms":      terms,
		"recipes":    out,
		"links":      vectors.graphNeighbors(ids, 3, graphMinSimilarity),
	})
}
