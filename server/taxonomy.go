package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"slices"
	"strconv"
	"strings"

	"github.com/pocketbase/dbx"
	validation "github.com/pocketbase/ozzo-validation/v4"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// Taxonomy management (issue #152). API rules let only admins write taxonomies and terms; these hooks give a new one
// its key (from the Spanish name) and its place (last), keep the key and a term's taxonomy fixed (search, URLs and
// filters use them), and refuse to delete a term that classifies something or a taxonomy that has terms. A term's
// uses move to another of the same taxonomy with POST /api/sobremesa/terms/{id}/move; POST …/{id}/clear (issue #154)
// takes it off every recipe and note.

func registerTaxonomyHooks(app core.App) {
	app.OnRecordCreate("taxonomies", "terms").BindFunc(func(e *core.RecordEvent) error {
		if e.Record.GetString("key") == "" {
			e.Record.Set("key", uniqueKey(e.App, e.Record))
		}
		return e.Next()
	})
	app.OnRecordCreateRequest("taxonomies", "terms").BindFunc(func(e *core.RecordRequestEvent) error {
		info, err := e.RequestInfo()
		if err != nil {
			return err
		}
		if _, sent := info.Body["sort"]; !sent {
			n, err := nextSort(e.App, e.Record)
			if err != nil {
				return e.InternalServerError("", err)
			}
			e.Record.Set("sort", n)
		}
		return e.Next()
	})
	app.OnRecordUpdateRequest("taxonomies", "terms").BindFunc(func(e *core.RecordRequestEvent) error {
		r, orig := e.Record, e.Record.Original()
		if r.GetString("key") != orig.GetString("key") {
			return apis.NewBadRequestError("La clave no se puede cambiar: la usan la búsqueda, las direcciones y los filtros.",
				validation.Errors{"key": validation.NewError("validation_key_fixed", "La clave no cambia.")})
		}
		if r.Collection().Name == "terms" && r.GetString("taxonomy") != orig.GetString("taxonomy") {
			return apis.NewBadRequestError("Un término no cambia de taxonomía.",
				validation.Errors{"taxonomy": validation.NewError("validation_taxonomy_fixed", "La taxonomía no cambia.")})
		}
		return e.Next()
	})

	// PocketBase would quietly drop the term from recipes and notes and empty the ingredients' category.
	app.OnRecordDeleteRequest("terms").BindFunc(func(e *core.RecordRequestEvent) error {
		usage, err := termUsage(e.App)
		if err != nil {
			return e.InternalServerError("", err)
		}
		if u := usage[e.Record.Id]; u != nil && u.Recipes+u.Notes+u.Ingredients+u.Children > 0 {
			return apis.NewBadRequestError(fmt.Sprintf("El término está en uso (%d recetas, %d memorias, %d ingredientes, %d términos hijos); "+
				"mueve lo asociado a otro término antes de borrarlo.", u.Recipes, u.Notes, u.Ingredients, u.Children), nil)
		}
		return e.Next()
	})
	// PocketBase already refuses (terms.taxonomy is required, without cascade), but with a generic English message.
	app.OnRecordDeleteRequest("taxonomies").BindFunc(func(e *core.RecordRequestEvent) error {
		n, err := e.App.CountRecords("terms", dbx.HashExp{"taxonomy": e.Record.Id})
		if err != nil {
			return e.InternalServerError("", err)
		}
		if n > 0 {
			return apis.NewBadRequestError("La taxonomía tiene términos; bórralos antes de borrarla.", nil)
		}
		return e.Next()
	})
}

// uniqueKey: the Spanish name as [a-z0-9_] without accents ("Día de muertos" → "dia_de_muertos"), with _2, _3… if
// another taxonomy (or term of the same taxonomy) has it. Within the field's length limit.
func uniqueKey(app core.App, r *core.Record) string {
	var name map[string]string
	r.UnmarshalJSONField("name", &name)
	limit, fallback, filter := 50, "taxonomia", "key = {:key}"
	if r.Collection().Name == "terms" {
		limit, fallback, filter = 60, "termino", "taxonomy = {:tax} && key = {:key}"
	}
	base := strings.ReplaceAll(slugify(name["es"]), "-", "_")
	if base == "" {
		base = fallback
	}
	key := strings.TrimRight(base[:min(len(base), limit)], "_") // slugify is ASCII: byte cuts are safe
	for i := 2; ; i++ {
		if _, err := app.FindFirstRecordByFilter(r.Collection().Name, filter, dbx.Params{"tax": r.GetString("taxonomy"), "key": key}); err != nil {
			return key
		}
		suffix := "_" + strconv.Itoa(i)
		key = strings.TrimRight(base[:min(len(base), limit-len(suffix))], "_") + suffix
	}
}

// nextSort: one past the last taxonomy, or the last term of the same taxonomy.
func nextSort(app core.App, r *core.Record) (int, error) {
	q := app.DB().NewQuery("SELECT COALESCE(MAX(sort), 0) + 1 FROM taxonomies")
	if r.Collection().Name == "terms" {
		q = app.DB().NewQuery("SELECT COALESCE(MAX(sort), 0) + 1 FROM terms WHERE taxonomy = {:tax}").Bind(dbx.Params{"tax": r.GetString("taxonomy")})
	}
	var n int
	return n, q.Row(&n)
}

// termUse: what a term classifies, in every status.
type termUse struct {
	Recipes     int `json:"recipes"`
	Notes       int `json:"notes"`
	Ingredients int `json:"ingredients"`
	Children    int `json:"children"`
}

// termUsage counts the uses of every term (all of them, unused ones with zeros).
func termUsage(app core.App) (map[string]*termUse, error) {
	var ids []string
	if err := app.DB().Select("id").From("terms").Column(&ids); err != nil {
		return nil, err
	}
	usage := make(map[string]*termUse, len(ids))
	for _, id := range ids {
		usage[id] = &termUse{}
	}
	counts := []struct {
		sql   string
		field func(*termUse) *int
	}{
		{listUses("recipes"), func(u *termUse) *int { return &u.Recipes }},
		{listUses("notes"), func(u *termUse) *int { return &u.Notes }},
		{"SELECT category AS term, COUNT(*) AS n FROM ingredients WHERE category != '' GROUP BY category", func(u *termUse) *int { return &u.Ingredients }},
		{"SELECT parent AS term, COUNT(*) AS n FROM terms WHERE parent != '' GROUP BY parent", func(u *termUse) *int { return &u.Children }},
	}
	for _, c := range counts {
		var rows []struct {
			Term string `db:"term"`
			N    int    `db:"n"`
		}
		if err := app.DB().NewQuery(c.sql).All(&rows); err != nil {
			return nil, err
		}
		for _, row := range rows {
			if u := usage[row.Term]; u != nil {
				*c.field(u) = row.N
			}
		}
	}
	return usage, nil
}

// listUses: per term, how many rows of table (recipes or notes) list it in their terms.
func listUses(table string) string {
	return "SELECT j.value AS term, COUNT(DISTINCT t.id) AS n FROM " + table + " t, " +
		"json_each(CASE WHEN json_valid(t.terms) THEN t.terms ELSE '[]' END) j GROUP BY j.value"
}

// GET /api/sobremesa/terms/usage → {"<termId>": {recipes, notes, ingredients, children}} for every term. Admins only.
func termUsageHandler(e *core.RequestEvent) error {
	if !isAdmin(e) {
		return e.ForbiddenError("Solo un admin ve el uso de los términos.", nil)
	}
	usage, err := termUsage(e.App)
	if err != nil {
		return e.InternalServerError("", err)
	}
	return e.JSON(http.StatusOK, usage)
}

// POST /api/sobremesa/terms/{id}/move {"to": "<termId>"} → {recipes, notes, ingredients, children}: how many records
// now point to `to` instead of {id}. Admins only. Rewrites the relations in SQL, in one transaction: no save hooks, so
// status, published_at, author, slug, nutrition and `updated` stay as they were and the editorial flow doesn't run.
// Then it refreshes the moved recipes' search index (the worker re-embeds them: the embedded text names the terms)
// and drops the caches those records feed. {id} itself stays, now unused, for the admin to delete.
func moveTermHandler(e *core.RequestEvent) error {
	if !isAdmin(e) {
		return e.ForbiddenError("Solo un admin mueve términos.", nil)
	}
	var body struct {
		To string `json:"to"`
	}
	if err := e.BindBody(&body); err != nil {
		return e.BadRequestError("", err)
	}
	from, err := e.App.FindRecordById("terms", e.Request.PathValue("id"))
	if err != nil {
		return e.NotFoundError("No existe ese término.", err)
	}
	if body.To == "" || body.To == from.Id {
		return e.BadRequestError("Elige otro término como destino.", nil)
	}
	to, err := e.App.FindRecordById("terms", body.To)
	if err != nil {
		return e.BadRequestError("El término destino no existe.", nil)
	}
	if to.GetString("taxonomy") != from.GetString("taxonomy") {
		return e.BadRequestError("El destino debe ser de la misma taxonomía.", nil)
	}
	// its children would become the destination's: a descendant as destination would be its own ancestor
	for p, hops := to.GetString("parent"), 0; p != "" && hops < 100; hops++ {
		if p == from.Id {
			return e.BadRequestError("El destino no puede estar dentro del término que mueves.", nil)
		}
		parent, err := e.App.FindRecordById("terms", p)
		if err != nil {
			break
		}
		p = parent.GetString("parent")
	}

	moved := map[string][]string{} // collection → ids of the rewritten records
	err = e.App.RunInTransaction(func(tx core.App) error {
		for _, table := range []string{"recipes", "notes"} {
			ids, err := moveInList(tx, table, from.Id, to.Id)
			if err != nil {
				return err
			}
			moved[table] = ids
		}
		for _, rel := range [][2]string{{"ingredients", "category"}, {"terms", "parent"}} {
			ids, err := moveInField(tx, rel[0], rel[1], from.Id, to.Id)
			if err != nil {
				return err
			}
			moved[rel[0]] = ids
		}
		return nil
	})
	if err != nil {
		return e.InternalServerError("No pudimos mover el término.", err)
	}

	refreshRewritten(e.App, moved, from, to)
	return e.JSON(http.StatusOK, termUse{Recipes: len(moved["recipes"]), Notes: len(moved["notes"]),
		Ingredients: len(moved["ingredients"]), Children: len(moved["terms"])})
}

// POST /api/sobremesa/terms/{id}/clear (no body, or {}) → {recipes, notes}: how many recipes and notes no longer list
// {id}. Admins only. Like move, it rewrites recipes.terms and notes.terms in SQL, in one transaction, without the save
// hooks, then reindexes the recipes and drops the caches. Ingredients and child terms keep pointing to {id}.
func clearTermHandler(e *core.RequestEvent) error {
	if !isAdmin(e) {
		return e.ForbiddenError("Solo un admin quita términos.", nil)
	}
	term, err := e.App.FindRecordById("terms", e.Request.PathValue("id"))
	if err != nil {
		return e.NotFoundError("No existe ese término.", err)
	}
	cleared := map[string][]string{} // collection → ids of the rewritten records
	err = e.App.RunInTransaction(func(tx core.App) error {
		for _, table := range []string{"recipes", "notes"} {
			ids, err := moveInList(tx, table, term.Id, "")
			if err != nil {
				return err
			}
			cleared[table] = ids
		}
		return nil
	})
	if err != nil {
		return e.InternalServerError("No pudimos quitar el término.", err)
	}
	refreshRewritten(e.App, cleared, term)
	return e.JSON(http.StatusOK, struct {
		Recipes int `json:"recipes"`
		Notes   int `json:"notes"`
	}{len(cleared["recipes"]), len(cleared["notes"])})
}

// refreshRewritten does after a SQL rewrite what the skipped saves would have: reindexes the rewritten recipes (the
// worker re-embeds them: the embedded text names the terms) and drops the caches of those records and of terms.
func refreshRewritten(app core.App, rewritten map[string][]string, terms ...*core.Record) {
	records := terms
	for collection, ids := range rewritten {
		list, err := app.FindRecordsByIds(collection, ids)
		if err != nil {
			app.Logger().Error("term rewrite: records not reloaded", "collection", collection, "error", err)
			continue
		}
		for _, r := range list {
			if collection == "recipes" {
				if err := indexRecipe(app, r); err != nil {
					app.Logger().Error("term rewrite: reindex failed", "recipe", r.Id, "error", err)
				}
			}
		}
		records = append(records, list...)
	}
	invalidateRecords(app, records...)
}

// moveInList replaces from with to in the terms of every row of table that lists from (once: if the row already
// had to, from just goes; with to empty, from just goes). Returns the ids of the rows it changed.
func moveInList(app core.App, table, from, to string) ([]string, error) {
	var rows []struct {
		Id    string `db:"id"`
		Terms string `db:"terms"`
	}
	err := app.DB().NewQuery("SELECT t.id, t.terms FROM " + table + " t WHERE EXISTS (SELECT 1 FROM " +
		"json_each(CASE WHEN json_valid(t.terms) THEN t.terms ELSE '[]' END) j WHERE j.value = {:from})").
		Bind(dbx.Params{"from": from}).All(&rows)
	if err != nil {
		return nil, err
	}
	ids := []string{}
	for _, r := range rows {
		var list []string
		if err := json.Unmarshal([]byte(r.Terms), &list); err != nil {
			return nil, fmt.Errorf("%s %s: terms is not a list: %w", table, r.Id, err)
		}
		out := []string{}
		for _, id := range list {
			if id == from {
				if to == "" {
					continue
				}
				id = to
			}
			if !slices.Contains(out, id) {
				out = append(out, id)
			}
		}
		j, _ := json.Marshal(out)
		if _, err := app.DB().Update(table, dbx.Params{"terms": string(j)}, dbx.HashExp{"id": r.Id}).Execute(); err != nil {
			return nil, fmt.Errorf("%s %s: %w", table, r.Id, err)
		}
		ids = append(ids, r.Id)
	}
	return ids, nil
}

// moveInField points the single relation field of table from from to to. Returns the ids of the rows it changed.
func moveInField(app core.App, table, field, from, to string) ([]string, error) {
	ids := []string{}
	if err := app.DB().Select("id").From(table).Where(dbx.HashExp{field: from}).Column(&ids); err != nil {
		return nil, err
	}
	if _, err := app.DB().Update(table, dbx.Params{field: to}, dbx.HashExp{field: from}).Execute(); err != nil {
		return nil, fmt.Errorf("%s.%s: %w", table, field, err)
	}
	return ids, nil
}
