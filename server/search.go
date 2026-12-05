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
	"github.com/labnl/sobremesa/server/recipetext"
	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// ---------------------------------------------------------------------------
// Index maintenance: every recipe save refreshes its FTS row and its
// recipe_index record (the short text of recipetext.Embed). The worker embeds recipe_index rows whose vector is empty.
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

// searchText is what full-text search indexes for a recipe: the embedded text plus tags, source, story and steps.
func searchText(r *core.Record, embedText string) string {
	parts := []string{embedText}
	var tags []string
	r.UnmarshalJSONField("tags", &tags)
	parts = append(parts, tags...)
	parts = append(parts, r.GetString("source"), r.GetString("story"), r.GetString("instructions"))
	return strings.Join(slices.DeleteFunc(parts, func(s string) bool { return strings.TrimSpace(s) == "" }), "\n")
}

func indexRecipe(app core.App, r *core.Record) error {
	text := recipetext.Embed(app, r)
	if _, err := app.DB().NewQuery("DELETE FROM recipes_fts WHERE recipe_id = {:id}").Bind(dbx.Params{"id": r.Id}).Execute(); err != nil {
		return err
	}
	if _, err := app.DB().NewQuery("INSERT INTO recipes_fts (recipe_id, title, body) VALUES ({:id}, {:title}, {:body})").
		Bind(dbx.Params{"id": r.Id, "title": r.GetString("title"), "body": searchText(r, text)}).Execute(); err != nil {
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
		if h.s >= minSimilarity && h.s >= hits[0].s-vectorMargin {
			ids = append(ids, h.id)
		}
	}
	return ids
}

// minSimilarity drops vector hits that are only noise. Tune it with real recipes.
var minSimilarity = float32(envFloat("SEARCH_MIN_SIMILARITY", 0.25))

// vectorMargin keeps only the head of the vector list: hits within this much of the best one. With MiniLM the
// absolute scores of unrelated recipes sit close to the relevant ones, so a fixed threshold alone lets the tail in.
var vectorMargin = float32(envFloat("SEARCH_VECTOR_MARGIN", 0.08))

// vectorMinWords: the vector only joins queries with at least this many content words (stopwords aside). For one or
// two words MiniLM's similarity is noise ("camote" lands near any recipe); those rely on full text and intent.
const vectorMinWords = 3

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

// stopwords are Spanish words that carry no dish in a natural query ("quiero preparar algo para este frío"),
// compared without accents. Dropping them keeps them from ranking every recipe that happens to contain them.
var stopwords = map[string]bool{}

func init() {
	for _, w := range strings.Fields(`a al algo algun alguna como con cocinar comida de del el en esa ese esta este estos estas
		hacer hoy la las lo los me mi mis o para por preparar puedo que quiero quisiera receta recetas se su sus un una unos
		unas y yo`) {
		stopwords[w] = true
	}
}

// queryWords splits free text into lowercase words and drops the stopwords, unless that leaves nothing.
func queryWords(q string) []string {
	words := strings.FieldsFunc(strings.ToLower(q), func(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsDigit(r) })
	kept := slices.DeleteFunc(slices.Clone(words), func(w string) bool { return stopwords[slugify(w)] })
	if len(kept) == 0 {
		return words
	}
	return kept
}

// useVector: the query has enough content words for its embedding to mean something (vectorMinWords).
func useVector(q string) bool {
	words := strings.FieldsFunc(strings.ToLower(q), func(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsDigit(r) })
	return len(slices.DeleteFunc(words, func(w string) bool { return stopwords[slugify(w)] })) >= vectorMinWords
}

// ftsQuery turns free text into an FTS5 prefix query, any word matching: "pan de muert" -> "pan"* OR "muert"*.
// bm25 still ranks the recipes that match more words first.
func ftsQuery(q string) string {
	words := queryWords(q)
	for i, w := range words {
		words[i] = `"` + w + `"*`
	}
	return strings.Join(words, " OR ")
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

// intentSearch reads the query as classification values: a query word that names a term (its Spanish name, or one
// of the synonyms an admin keeps in terms.meta.synonyms, e.g. "frío" for winter) brings the published recipes with
// that term, those with more matched terms first. Inactive terms and hidden taxonomies count too: hiding is about
// what the web shows, not about what a query means. It's a third ranked list for rrf: it lifts, never
// filters. Names and synonyms of several words need all of them in the query; "Snack / Botana" is two names.
func intentSearch(app core.App, q string, n int) []string {
	var words []string
	for _, w := range queryWords(q) {
		words = append(words, slugify(w))
	}
	terms, err := app.FindAllRecords("terms")
	if err != nil {
		app.Logger().Error("search intent: terms not read", "error", err)
		return nil
	}
	var matched []string
	for _, t := range terms {
		var name map[string]string
		var meta struct {
			Synonyms []string `json:"synonyms"`
		}
		t.UnmarshalJSONField("name", &name)
		t.UnmarshalJSONField("meta", &meta)
		for _, phrase := range append(strings.Split(name["es"], "/"), meta.Synonyms...) {
			if phraseMatches(phrase, words) {
				matched = append(matched, t.Id)
				break
			}
		}
	}
	if len(matched) == 0 {
		return nil
	}
	or := make([]string, len(matched))
	params := dbx.Params{}
	for i, id := range matched {
		p := "t" + strconv.Itoa(i)
		or[i], params[p] = "terms ~ {:"+p+"}", id
	}
	found, err := app.FindRecordsByFilter("recipes", `status = "published" && (`+strings.Join(or, " || ")+")", "-published_at", n, 0, params)
	if err != nil {
		app.Logger().Error("search intent: recipes not read", "error", err)
		return nil
	}
	hits := func(r *core.Record) int {
		c := 0
		for _, id := range r.GetStringSlice("terms") {
			if slices.Contains(matched, id) {
				c++
			}
		}
		return c
	}
	sort.SliceStable(found, func(i, j int) bool { return hits(found[i]) > hits(found[j]) })
	ids := make([]string, len(found))
	for i, r := range found {
		ids[i] = r.Id
	}
	return ids
}

// phraseMatches: every word of the phrase (stopwords aside) matches a query word; words are compared without accents.
func phraseMatches(phrase string, query []string) bool {
	words := slices.DeleteFunc(strings.Split(slugify(phrase), "-"), func(w string) bool { return w == "" || stopwords[w] })
	if len(words) == 0 {
		return false
	}
	for _, p := range words {
		if !slices.ContainsFunc(query, func(w string) bool { return wordMatches(w, p) }) {
			return false
		}
	}
	return true
}

// wordMatches a query word w against a name word p: equal, a plural or short inflection of it ("sopas", "frios"),
// or a prefix of at least 4 letters ("invier").
func wordMatches(w, p string) bool {
	switch {
	case len(w) < 3:
		return false
	case w == p:
		return true
	case strings.HasPrefix(w, p):
		return len(p) >= 3 && len(w)-len(p) <= 2
	default:
		return len(w) >= 4 && strings.HasPrefix(p, w)
	}
}

// ---------------------------------------------------------------------------
// GET /api/sobremesa/search
//   q            free text (hybrid: FTS + vectors + classification names and synonyms)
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
		lists := [][]string{ftsSearch(app, q, 100), intentSearch(app, q, 100)}
		if useVector(q) {
			if v := embedQuery(q); v != nil {
				vectors.load(app)
				lists = append(lists, vectors.nearest(v, 10))
			}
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

	if err := apis.EnrichRecords(e, items, "terms.taxonomy", "author"); err != nil {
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
