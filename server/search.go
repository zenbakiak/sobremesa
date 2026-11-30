package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"math"
	"net/http"
	"os"
	"slices"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode"

	"github.com/labnl/sobremesa/server/cache"
	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// ---------------------------------------------------------------------------
// Index maintenance: every recipe save refreshes its FTS row and its
// recipe_index record. The worker embeds recipe_index rows whose vector is empty.
// ---------------------------------------------------------------------------

func registerSearchHooks(app core.App) {
	reindex := func(e *core.RecordEvent) error {
		if err := e.Next(); err != nil {
			return err
		}
		if err := indexRecipe(e.App, e.Record); err != nil {
			e.App.Logger().Error("reindex failed", "recipe", e.Record.Id, "error", err)
		}
		return nil
	}
	app.OnRecordAfterCreateSuccess("recipes").BindFunc(reindex)
	app.OnRecordAfterUpdateSuccess("recipes").BindFunc(reindex)
	app.OnRecordAfterDeleteSuccess("recipes").BindFunc(func(e *core.RecordEvent) error {
		e.App.DB().NewQuery("DELETE FROM recipes_fts WHERE recipe_id = {:id}").Bind(dbx.Params{"id": e.Record.Id}).Execute()
		vectors.set(e.Record.Id, nil)
		return e.Next()
	})

	syncVector := func(e *core.RecordEvent) error {
		var v []float32
		e.Record.UnmarshalJSONField("vector", &v)
		vectors.set(e.Record.GetString("recipe"), v)
		return e.Next()
	}
	app.OnRecordAfterCreateSuccess("recipe_index").BindFunc(syncVector)
	app.OnRecordAfterUpdateSuccess("recipe_index").BindFunc(syncVector)
}

// searchText is what gets indexed (FTS) and embedded (vector) for a recipe.
func searchText(app core.App, r *core.Record) string {
	parts := []string{r.GetString("title"), r.GetString("summary")}
	var lines []IngredientLine
	r.UnmarshalJSONField("ingredient_lines", &lines)
	for _, l := range lines {
		parts = append(parts, l.Text)
	}
	if terms, err := app.FindRecordsByIds("terms", r.GetStringSlice("terms")); err == nil {
		for _, t := range terms {
			var name map[string]string
			t.UnmarshalJSONField("name", &name)
			parts = append(parts, name["es"])
		}
	}
	var tags []string
	r.UnmarshalJSONField("tags", &tags)
	parts = append(parts, tags...)
	parts = append(parts, r.GetString("source"), r.GetString("story"), r.GetString("instructions"))
	return strings.Join(slices.DeleteFunc(parts, func(s string) bool { return strings.TrimSpace(s) == "" }), "\n")
}

func indexRecipe(app core.App, r *core.Record) error {
	text := searchText(app, r)
	if _, err := app.DB().NewQuery("DELETE FROM recipes_fts WHERE recipe_id = {:id}").Bind(dbx.Params{"id": r.Id}).Execute(); err != nil {
		return err
	}
	if _, err := app.DB().NewQuery("INSERT INTO recipes_fts (recipe_id, title, body) VALUES ({:id}, {:title}, {:body})").
		Bind(dbx.Params{"id": r.Id, "title": r.GetString("title"), "body": text}).Execute(); err != nil {
		return err
	}

	sum := sha256.Sum256([]byte(text))
	hash := hex.EncodeToString(sum[:])
	idx, err := app.FindFirstRecordByData("recipe_index", "recipe", r.Id)
	if err != nil {
		col, err := app.FindCollectionByNameOrId("recipe_index")
		if err != nil {
			return err
		}
		idx = core.NewRecord(col)
		idx.Set("recipe", r.Id)
	} else if idx.GetString("hash") == hash {
		return nil
	}
	idx.Set("text", text)
	idx.Set("hash", hash)
	idx.Set("vector", nil) // the worker re-embeds it
	return app.Save(idx)
}

// ---------------------------------------------------------------------------
// Vector index: brute-force cosine over an in-memory map.
// ponytail: ~10k recipes × 384 dims scans in a few ms; past ~100k move to sqlite-vec.
// ---------------------------------------------------------------------------

type vectorIndex struct {
	mu     sync.RWMutex
	loaded bool
	v      map[string][]float32
}

var vectors = &vectorIndex{v: map[string][]float32{}}

func (x *vectorIndex) set(id string, v []float32) {
	x.mu.Lock()
	defer x.mu.Unlock()
	if len(v) == 0 {
		delete(x.v, id)
	} else {
		x.v[id] = normalize(v)
	}
}

func (x *vectorIndex) load(app core.App) {
	x.mu.Lock()
	defer x.mu.Unlock()
	if x.loaded {
		return
	}
	rows, _ := app.FindAllRecords("recipe_index", dbx.NewExp("vector IS NOT NULL AND vector != 'null'"))
	for _, r := range rows {
		var v []float32
		if r.UnmarshalJSONField("vector", &v) == nil && len(v) > 0 {
			x.v[r.GetString("recipe")] = normalize(v)
		}
	}
	x.loaded = true
}

func (x *vectorIndex) nearest(q []float32, n int) []string {
	q = normalize(q)
	type hit struct {
		id string
		s  float32
	}
	x.mu.RLock()
	hits := make([]hit, 0, len(x.v))
	for id, v := range x.v {
		if len(v) == len(q) {
			var s float32
			for i := range v {
				s += v[i] * q[i]
			}
			hits = append(hits, hit{id, s})
		}
	}
	x.mu.RUnlock()
	sort.Slice(hits, func(i, j int) bool { return hits[i].s > hits[j].s })
	ids := []string{}
	for _, h := range hits[:min(n, len(hits))] {
		if h.s >= minSimilarity {
			ids = append(ids, h.id)
		}
	}
	return ids
}

// minSimilarity drops vector hits that are only noise. Tune it with real recipes.
var minSimilarity = float32(envFloat("SEARCH_MIN_SIMILARITY", 0.25))

func normalize(v []float32) []float32 {
	var n float64
	for _, x := range v {
		n += float64(x * x)
	}
	if n == 0 {
		return v
	}
	out := make([]float32, len(v))
	for i, x := range v {
		out[i] = float32(float64(x) / math.Sqrt(n))
	}
	return out
}

// embedQuery asks the worker for the query vector, or reads it from sm:emb: when the cache is on (the same text,
// lowercased and with single spaces, always gives the same vector for one model). Search degrades to FTS-only
// when it fails.
func embedQuery(q string) []float32 {
	q = strings.Join(strings.Fields(strings.ToLower(q)), " ")
	key := "sm:emb:" + envStr("EMBED_MODEL", defaultEmbedModel) + ":" + sha(q)
	if b, state := kv.Get(key); state == cache.Hit && len(b)%4 == 0 {
		v := make([]float32, len(b)/4)
		for i := range v {
			v[i] = math.Float32frombits(binary.LittleEndian.Uint32(b[i*4:]))
		}
		return v
	}
	body, _ := json.Marshal(map[string]string{"text": q})
	c := http.Client{Timeout: 3 * time.Second}
	res, err := c.Post(envStr("WORKER_URL", "http://127.0.0.1:8091")+"/embed", "application/json", bytes.NewReader(body))
	if err != nil {
		return nil
	}
	defer res.Body.Close()
	var out struct{ Vector []float32 }
	if res.StatusCode != 200 || json.NewDecoder(res.Body).Decode(&out) != nil {
		return nil
	}
	if len(out.Vector) > 0 {
		b := make([]byte, 0, len(out.Vector)*4)
		for _, x := range out.Vector {
			b = binary.LittleEndian.AppendUint32(b, math.Float32bits(x))
		}
		kv.Set(key, b, embedTTL)
	}
	return out.Vector
}

// defaultEmbedModel is the worker's default (worker/src/embed.ts); both read EMBED_MODEL.
const defaultEmbedModel = "Xenova/paraphrase-multilingual-MiniLM-L12-v2"

// ---------------------------------------------------------------------------
// Query helpers
// ---------------------------------------------------------------------------

// ftsQuery turns free text into an FTS5 prefix query: "pan muert" -> "pan"* "muert"*
func ftsQuery(q string) string {
	words := strings.FieldsFunc(strings.ToLower(q), func(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsDigit(r) })
	for i, w := range words {
		words[i] = `"` + w + `"*`
	}
	return strings.Join(words, " ")
}

// rrf fuses ranked id lists with reciprocal rank fusion (k = 60).
func rrf(lists ...[]string) []string {
	score := map[string]float64{}
	order := []string{}
	for _, l := range lists {
		for rank, id := range l {
			if _, ok := score[id]; !ok {
				order = append(order, id)
			}
			score[id] += 1 / float64(60+rank+1)
		}
	}
	sort.SliceStable(order, func(i, j int) bool { return score[order[i]] > score[order[j]] })
	return order
}

func ftsSearch(app core.App, q string, n int) []string {
	fq := ftsQuery(q)
	if fq == "" {
		return nil
	}
	var rows []struct {
		Id string `db:"recipe_id"`
	}
	app.DB().NewQuery("SELECT recipe_id FROM recipes_fts WHERE recipes_fts MATCH {:q} ORDER BY bm25(recipes_fts, 0, 5, 1) LIMIT {:n}").
		Bind(dbx.Params{"q": fq, "n": n}).All(&rows)
	ids := make([]string, len(rows))
	for i, r := range rows {
		ids[i] = r.Id
	}
	return ids
}

// ---------------------------------------------------------------------------
// GET /api/sobremesa/search
//   q            free text (hybrid: FTS + vectors)
//   terms        taxonomy:key list; any value of a taxonomy, every taxonomy — "dish_type:soup,dish_type:stew,diet:vegetarian"
//   ingredients  ingredient keys, all required — "pollo,papa,espinaca"
//   difficulty   easy | intermediate | advanced
//   page, perPage
// Only published recipes. Response: { page, perPage, hasMore, items }
// ---------------------------------------------------------------------------

func searchHandler(e *core.RequestEvent) error {
	app := e.App
	qp := e.Request.URL.Query()
	page := max(1, atoiOr(qp.Get("page"), 1))
	perPage := min(60, max(1, atoiOr(qp.Get("perPage"), 24)))

	filter := []string{`status = "published"`}
	params := dbx.Params{}
	// Terms: OR inside a taxonomy, AND between taxonomies — (soup || dessert) && navidad.
	// `rel ~ id` (not `rel.id ?= id`): ANDed `?=` on one relation all match the SAME related row.
	// Unknown values are dropped; a taxonomy with no known value matches nothing.
	groups := map[string][]string{}
	order := []string{}
	for i, tk := range splitList(qp.Get("terms")) {
		tax, key, _ := strings.Cut(tk, ":")
		if _, seen := groups[tax]; !seen {
			groups[tax], order = []string{}, append(order, tax)
		}
		t, err := app.FindFirstRecordByFilter("terms", "taxonomy.key = {:tax} && key = {:key}", dbx.Params{"tax": tax, "key": key})
		if err != nil {
			continue
		}
		p := "t" + strconv.Itoa(i)
		groups[tax], params[p] = append(groups[tax], "terms ~ {:"+p+"}"), t.Id
	}
	for _, tax := range order {
		if len(groups[tax]) == 0 {
			return e.JSON(http.StatusOK, emptyPage(page, perPage))
		}
		filter = append(filter, "("+strings.Join(groups[tax], " || ")+")")
	}
	for i, key := range splitList(qp.Get("ingredients")) {
		ing, err := app.FindFirstRecordByData("ingredients", "key", key)
		if err != nil {
			return e.JSON(http.StatusOK, emptyPage(page, perPage))
		}
		p := "i" + strconv.Itoa(i)
		filter, params[p] = append(filter, "ingredients ~ {:"+p+"}"), ing.Id
	}
	if d := qp.Get("difficulty"); d != "" {
		filter, params["d"] = append(filter, "difficulty = {:d}"), d
	}

	var items []*core.Record
	hasMore := false
	if q := strings.TrimSpace(qp.Get("q")); q != "" {
		lists := [][]string{ftsSearch(app, q, 100)}
		if v := embedQuery(q); v != nil {
			vectors.load(app)
			lists = append(lists, vectors.nearest(v, 100))
		}
		ranked := rrf(lists...)
		if len(ranked) == 0 {
			return e.JSON(http.StatusOK, emptyPage(page, perPage))
		}
		or := make([]string, len(ranked))
		for i, id := range ranked {
			p := "c" + strconv.Itoa(i)
			or[i], params[p] = "id = {:"+p+"}", id
		}
		filter = append(filter, "("+strings.Join(or, " || ")+")")
		found, err := app.FindRecordsByFilter("recipes", strings.Join(filter, " && "), "", 0, 0, params)
		if err != nil {
			return e.InternalServerError("", err)
		}
		pos := map[string]int{}
		for i, id := range ranked {
			pos[id] = i
		}
		sort.Slice(found, func(i, j int) bool { return pos[found[i].Id] < pos[found[j].Id] })
		start := min(len(found), (page-1)*perPage)
		end := min(len(found), start+perPage)
		items, hasMore = found[start:end], end < len(found)
	} else {
		found, err := app.FindRecordsByFilter("recipes", strings.Join(filter, " && "), "-published_at", perPage+1, (page-1)*perPage, params)
		if err != nil {
			return e.InternalServerError("", err)
		}
		hasMore = len(found) > perPage
		items = found[:min(perPage, len(found))]
	}

	if err := apis.EnrichRecords(e, items, "terms", "author"); err != nil {
		return e.InternalServerError("", err)
	}
	return e.JSON(http.StatusOK, map[string]any{"page": page, "perPage": perPage, "hasMore": hasMore, "items": items})
}

func emptyPage(page, perPage int) map[string]any {
	return map[string]any{"page": page, "perPage": perPage, "hasMore": false, "items": []any{}}
}

func splitList(s string) []string {
	return slices.DeleteFunc(strings.Split(s, ","), func(x string) bool { return strings.TrimSpace(x) == "" })
}

func atoiOr(s string, def int) int {
	if n, err := strconv.Atoi(s); err == nil {
		return n
	}
	return def
}

func envStr(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

func envFloat(k string, def float64) float64 {
	if f, err := strconv.ParseFloat(os.Getenv(k), 64); err == nil {
		return f
	}
	return def
}
