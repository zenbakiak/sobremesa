package main

import (
	"bytes"
	"net/http"
	"os"
	"slices"
	"strings"
	"time"

	"github.com/labnl/sobremesa/server/cache"
	"github.com/pocketbase/pocketbase/core"
)

// Shared cache (PRD-22, docs/api.md "Caché"). With ENABLE_CACHE=true and CACHE_URL, anonymous public reads are kept
// in Valkey and every save of a public collection deletes what it made stale; with CLOUDFLARE_ZONE_ID and
// CLOUDFLARE_API_TOKEN, the public routes also let Cloudflare keep them (s-maxage + Cache-Tag) and saves purge them.
// Off (the default), nothing here runs and no response changes.

var (
	kv            *cache.Client // nil: cache off
	purger        *cache.Purger // nil: no Cloudflare in front, or cache off
	cloudflareAPI = "https://api.cloudflare.com/client/v4"
	purgeDelay    = 2 * time.Second
	purgeRetries  = []time.Duration{5 * time.Second, 30 * time.Second}
)

const (
	cacheTTL = 10 * time.Minute // backstop for API reads and routes; saves invalidate them before
	embedTTL = 24 * time.Hour
	statsTTL = 30 * time.Second // public totals are never invalidated: hearts and views change all the time

	edgeCacheControl = "public, max-age=0, s-maxage=600, stale-while-revalidate=60"
	noStoreControl   = "private, no-store"
)

// cacheDeps is what a save in one collection makes stale.
type cacheDeps struct {
	api    []string // cached collections whose sm:api: keys go (expand reaches across relations)
	routes []string // sm:rt: families of the /api/sobremesa routes
	tags   func(app core.App, r *core.Record) []string
}

// cacheMap is the only map from collections to cache keys and tags; Next (sm:tag:*) and Cloudflare (Cache-Tag) use
// the same tags. The keys are the collections that trigger invalidation; cachedCollections are the ones whose
// anonymous reads are stored.
var cacheMap = map[string]cacheDeps{
	"recipes": {
		api:    []string{"recipes", "notes", "media"}, // notes and media are visible by their recipe's status
		routes: []string{"graph", "related", "search", "memories", "profiles"},
		tags: func(app core.App, r *core.Record) []string {
			return appendProfiles([]string{"recipes", "recipe:" + r.Id}, r.GetString("author"), r.Original().GetString("author"))
		},
	},
	// the worker's embedding: graph links, related recipes and semantic search
	"recipe_index": {
		routes: []string{"graph", "related", "search"},
		tags: func(app core.App, r *core.Record) []string {
			return []string{"recipes", "recipe:" + r.GetString("recipe")}
		},
	},
	"notes": {
		api:    []string{"notes", "media", "recipes"},
		routes: []string{"graph", "memories", "profiles"},
		tags: func(app core.App, r *core.Record) []string {
			return appendProfiles(recipeTag([]string{"notes"}, r.GetString("recipe")), r.GetString("author"))
		},
	},
	"media": {
		api:    []string{"media", "notes", "recipes"},
		routes: []string{"memories", "profiles"},
		tags: func(app core.App, r *core.Record) []string {
			recipe := r.GetString("recipe")
			if n, err := app.FindRecordById("notes", r.GetString("note")); recipe == "" && err == nil {
				recipe = n.GetString("recipe")
			}
			return recipeTag([]string{"media"}, recipe)
		},
	},
	"taxonomies":     taxonomyDeps,
	"terms":          taxonomyDeps,
	"ingredients":    {api: []string{"ingredients", "recipes"}, routes: []string{"graph", "search"}, tags: fixedTags("taxonomy")},
	"faqs":           faqDeps,
	"faq_categories": faqDeps,
	"hero_slides":    {api: []string{"hero_slides"}, tags: fixedTags("slides")},
	"legal_pages":    {api: []string{"legal_pages"}, tags: fixedTags("legal")},
	// not cached itself (sessions, hidden fields), but its name and avatar are in expand=author and the profiles
	"users": {
		api:    []string{"recipes", "notes", "media"},
		routes: []string{"profiles", "memories", "search"},
		tags:   func(app core.App, r *core.Record) []string { return []string{"profile:" + r.Id} },
	},
}

var (
	taxonomyDeps = cacheDeps{api: []string{"taxonomies", "terms", "ingredients", "recipes", "notes"},
		routes: []string{"graph", "related", "search", "profiles"}, tags: fixedTags("taxonomy")} // profiles: favorites expand terms.taxonomy
	faqDeps = cacheDeps{api: []string{"faqs", "faq_categories"}, tags: fixedTags("faq")}

	cachedCollections = []string{"recipes", "notes", "media", "taxonomies", "terms", "ingredients", "faqs", "faq_categories", "hero_slides", "legal_pages"}
)

func fixedTags(tags ...string) func(core.App, *core.Record) []string {
	return func(core.App, *core.Record) []string { return tags }
}

func recipeTag(tags []string, recipe string) []string {
	if recipe != "" {
		tags = append(tags, "recipe:"+recipe)
	}
	return tags
}

func appendProfiles(tags []string, users ...string) []string {
	for _, u := range users {
		if u != "" && !slices.Contains(tags, "profile:"+u) {
			tags = append(tags, "profile:"+u)
		}
	}
	return tags
}

// Cache-Tag of each route at the edge: the tags whose invalidation changes its response.
func graphTags(e *core.RequestEvent) []string  { return []string{"recipes", "notes", "taxonomy"} }
func searchTags(e *core.RequestEvent) []string { return []string{"recipes", "taxonomy"} }
func relatedTags(e *core.RequestEvent) []string {
	return []string{"recipes", "recipe:" + e.Request.PathValue("id"), "taxonomy"}
}
func profileTags(e *core.RequestEvent) []string {
	return []string{"profile:" + e.Request.PathValue("id"), "recipes", "notes"}
}

func registerCacheHooks(app core.App) {
	names := make([]string, 0, len(cacheMap))
	for name := range cacheMap {
		names = append(names, name)
	}
	app.OnRecordAfterCreateSuccess(names...).BindFunc(invalidateCache)
	app.OnRecordAfterUpdateSuccess(names...).BindFunc(invalidateCache)
	app.OnRecordAfterDeleteSuccess(names...).BindFunc(invalidateCache)
}

// startCache reads the environment when the server starts serving (the app's logger is ready by then).
func startCache(app core.App) {
	kv.Close()
	kv, purger = nil, nil
	url := os.Getenv("CACHE_URL")
	if os.Getenv("ENABLE_CACHE") != "true" || url == "" {
		return
	}
	c, err := cache.New(url, app.Logger())
	if err != nil {
		app.Logger().Error("invalid CACHE_URL, cache off", "error", err)
		return
	}
	kv = c
	zone, token := os.Getenv("CLOUDFLARE_ZONE_ID"), os.Getenv("CLOUDFLARE_API_TOKEN")
	if zone == "" || token == "" {
		return
	}
	purger = &cache.Purger{API: cloudflareAPI, Zone: zone, Token: token, ByURL: os.Getenv("CLOUDFLARE_PURGE") == "urls",
		Delay: purgeDelay, Retries: purgeRetries, Log: app.Logger(), Client: &http.Client{Timeout: 10 * time.Second}}
}

func invalidateCache(e *core.RecordEvent) error {
	invalidateRecords(e.App, e.Record)
	return e.Next()
}

// invalidateRecords deletes and purges what saving these records made stale, in one pass (moving a term rewrites
// many records without saving them one by one, taxonomy.go).
func invalidateRecords(app core.App, records ...*core.Record) {
	if kv == nil {
		return
	}
	var prefixes, tags, urls []string
	for _, rec := range records {
		deps := cacheMap[rec.Collection().Name]
		for _, c := range deps.api {
			prefixes = append(prefixes, "sm:api:"+c+":")
		}
		for _, r := range deps.routes {
			prefixes = append(prefixes, "sm:rt:"+r+":")
		}
		t := deps.tags(app, rec)
		tags = append(tags, t...)
		if purger != nil && purger.ByURL {
			urls = append(urls, tagURLs(app, rec, t)...)
		}
	}
	slices.Sort(prefixes)
	slices.Sort(tags)
	prefixes, tags = slices.Compact(prefixes), slices.Compact(tags)
	kv.Invalidate(prefixes, tags)
	if purger != nil {
		slices.Sort(urls)
		purger.Purge(tags, slices.Compact(urls))
	}
}

// tagURLs lists the public URLs that carry each tag, for CLOUDFLARE_PURGE=urls (exact URLs: query-string variants of
// a route, like ?page=2, are left to the s-maxage backstop).
func tagURLs(app core.App, rec *core.Record, tags []string) []string {
	web, api := appURL(), apiURL()+"/api/sobremesa"
	urls := []string{}
	for _, t := range tags {
		kind, id, _ := strings.Cut(t, ":")
		switch kind {
		case "recipes", "taxonomy":
			urls = append(urls, web+"/", web+"/recetas", web+"/buscar", web+"/grafo", api+"/graph", api+"/search")
		case "notes", "media":
			urls = append(urls, web+"/memorias", api+"/graph")
		case "faq":
			urls = append(urls, web+"/preguntas-frecuentes")
		case "slides":
			urls = append(urls, web+"/")
		case "legal": // each page lives at /<slug>; a renamed slug purges the old one too
			for _, slug := range []string{rec.GetString("slug"), rec.Original().GetString("slug")} {
				if slug != "" {
					urls = append(urls, web+"/"+slug)
				}
			}
		case "profile":
			p := web + "/perfil/" + id
			urls = append(urls, p, p+"/favoritos", p+"/memorias", p+"/mis-recetas", api+"/profiles/"+id)
		case "recipe":
			slugs := []string{}
			if r, err := app.FindRecordById("recipes", id); err == nil {
				slugs = append(slugs, r.GetString("slug"))
			} else if rec.Collection().Name == "recipes" && rec.Id == id { // just deleted
				slugs = append(slugs, rec.GetString("slug"))
			}
			if rec.Collection().Name == "recipes" && rec.Id == id { // an admin renamed the slug: the old URL goes too
				slugs = append(slugs, rec.Original().GetString("slug"))
			}
			for _, slug := range slugs {
				if slug != "" {
					urls = append(urls, web+"/recetas/"+slug, web+"/recetas/"+slug+"/memorias")
				}
			}
			urls = append(urls, api+"/recipes/"+id+"/related")
		}
	}
	slices.Sort(urls)
	return slices.Compact(urls)
}

// personal: the response may depend on who asks (session, the SDK's pb_auth cookie, the anonymous X-Visitor id),
// so it is never read from nor written to the cache.
func personal(r *http.Request) bool {
	if r.Header.Get("Authorization") != "" || r.Header.Get("X-Visitor") != "" {
		return true
	}
	_, err := r.Cookie("pb_auth")
	return err == nil
}

// collectionCache: PocketBase's own record reads. Never at the edge (Cloudflare can't tell sessions apart), so all of
// /api/collections/* is private; anonymous GETs of cachedCollections are kept in sm:api:<collection>:<hash of the URL>.
func collectionCache(e *core.RequestEvent) error {
	if kv == nil || !strings.HasPrefix(e.Request.URL.Path, "/api/collections/") {
		return e.Next()
	}
	e.Response.Header().Set("Cache-Control", noStoreControl)
	parts := strings.Split(strings.TrimPrefix(e.Request.URL.Path, "/api/collections/"), "/")
	if e.Request.Method != http.MethodGet || len(parts) < 2 || len(parts) > 3 || parts[1] != "records" {
		return e.Next()
	}
	col, err := e.App.FindCachedCollectionByNameOrId(parts[0])
	if err != nil || !slices.Contains(cachedCollections, col.Name) {
		return e.Next()
	}
	return serveCached(e, "sm:api:"+col.Name+":", nil)
}

// routeCache: a public /api/sobremesa route, kept for anonymous visitors in sm:rt:<family>:<hash of the URL>, or
// sm:rt:<family>:<{id}>:<hash> with perID (so one person's keys can go alone). With edgeTags, also at Cloudflare:
// only for routes whose response never depends on who asks; nil keeps it in Valkey only.
func routeCache(family string, perID bool, edgeTags func(*core.RequestEvent) []string) func(*core.RequestEvent) error {
	return func(e *core.RequestEvent) error {
		if kv == nil {
			return e.Next()
		}
		prefix := "sm:rt:" + family + ":"
		if perID {
			prefix += e.Request.PathValue("id") + ":"
		}
		var tags []string
		if edgeTags != nil {
			tags = edgeTags(e)
		}
		return serveCached(e, prefix, tags)
	}
}

// likeCache: a heart changes the counters in /memories and the favourites of whoever gives it (signed in: anonymous
// hearts are no one's favourites), here and in Next (sm:tag:profile:<id>). No Cloudflare purge: memories and
// favorites are not at the edge, and a purge per heart would hit the API's rate limit; /perfil/<id> pages at the edge
// wait for their s-maxage.
func likeCache(e *core.RequestEvent, who string) {
	prefixes, tags := []string{"sm:rt:memories:"}, []string{}
	if id, ok := strings.CutPrefix(who, "u:"); ok {
		prefixes, tags = append(prefixes, "sm:rt:profiles:"+id+":"), append(tags, "profile:"+id)
	}
	kv.Invalidate(prefixes, tags)
}

// noStore marks a route that depends on who asks (or counts something) as never cacheable.
func noStore(e *core.RequestEvent) error {
	if kv != nil {
		e.Response.Header().Set("Cache-Control", noStoreControl)
	}
	return e.Next()
}

// serveCached answers from the cache or runs the handler and stores its 200. edgeTags != nil lets Cloudflare keep it.
func serveCached(e *core.RequestEvent, prefix string, edgeTags []string) error {
	h := e.Response.Header()
	if personal(e.Request) {
		h.Set("X-Cache", string(cache.Bypass))
		h.Set("Cache-Control", noStoreControl)
		return e.Next()
	}
	if edgeTags != nil && purger != nil {
		h.Set("Cache-Control", edgeCacheControl)
		h.Set("Cache-Tag", strings.Join(edgeTags, ","))
	}
	key := prefix + sha(e.Request.URL.RequestURI())
	body, state := kv.Get(key)
	h.Set("X-Cache", string(state))
	if state == cache.Hit {
		h.Set("Content-Type", "application/json")
		e.Response.WriteHeader(http.StatusOK)
		_, err := e.Response.Write(body)
		return err
	}
	stamp := kv.Stamp(key)
	w := &captureWriter{ResponseWriter: e.Response}
	e.Response = w
	err := e.Next()
	if err != nil { // PocketBase writes the error response after the middlewares return
		uncacheable(h)
	} else if state == cache.Miss && w.status == http.StatusOK {
		kv.SetFresh(stamp, key, w.body.Bytes(), cacheTTL)
	}
	return err
}

// captureWriter keeps a copy of the body, and makes anything but a 200 (404, errors) uncacheable everywhere.
type captureWriter struct {
	http.ResponseWriter
	status int
	body   bytes.Buffer
}

func (w *captureWriter) WriteHeader(status int) {
	if w.status == 0 {
		w.status = status
		if status != http.StatusOK {
			uncacheable(w.Header())
		}
	}
	w.ResponseWriter.WriteHeader(status)
}

func uncacheable(h http.Header) {
	h.Set("Cache-Control", noStoreControl)
	h.Set("X-Cache", string(cache.Bypass))
	h.Del("Cache-Tag")
}

func (w *captureWriter) Write(b []byte) (int, error) {
	if w.status == 0 {
		w.WriteHeader(http.StatusOK)
	}
	w.body.Write(b)
	return w.ResponseWriter.Write(b)
}

func (w *captureWriter) Unwrap() http.ResponseWriter { return w.ResponseWriter }
