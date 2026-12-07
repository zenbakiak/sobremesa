package main

import (
	"cmp"
	"encoding/json"
	"reflect"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/labnl/sobremesa/server/nutrition"
	"github.com/labnl/sobremesa/server/recipecolor"
	validation "github.com/pocketbase/ozzo-validation/v4"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"golang.org/x/text/unicode/norm"
)

// Editorial workflow. Editors and admins may move a recipe to any status;
// authors only along these edges ("" = creating). published → draft unpublishes it to edit it.
// Readers follow them too on their notes (the API rules keep them off recipes).
var authorTransitions = map[string][]string{
	"":          {"draft", "in_review"},
	"draft":     {"in_review", "archived"},
	"in_review": {"draft"},
	"published": {"archived", "draft"},
	"archived":  {"draft"},
}

func canTransition(role, from, to string) bool {
	if from == to || role == "editor" || role == "admin" {
		return true
	}
	return (role == "author" || role == "reader") && slices.Contains(authorTransitions[from], to)
}

// actorRole is the role used for permission checks; superusers act as admins.
func actorRole(e *core.RecordRequestEvent) string {
	if e.HasSuperuserAuth() {
		return "admin"
	}
	if e.Auth == nil {
		return ""
	}
	return e.Auth.GetString("role")
}

// IngredientLine is one line of a recipe's ingredient list (recipes.ingredient_lines).
// Ingredient is the canonical ingredients record id, when the line was linked to one.
type IngredientLine struct {
	Group      string   `json:"group,omitempty"`
	Quantity   *float64 `json:"quantity,omitempty"`
	Unit       string   `json:"unit,omitempty"`
	Ingredient string   `json:"ingredient,omitempty"`
	Text       string   `json:"text"`
	Note       string   `json:"note,omitempty"`
}

func linkedIngredients(lines []IngredientLine) []string {
	ids := []string{}
	for _, l := range lines {
		if l.Ingredient != "" && !slices.Contains(ids, l.Ingredient) {
			ids = append(ids, l.Ingredient)
		}
	}
	return ids
}

// draftOnlyMsg: the 403 for an author changing a recipe, note or media item that is not a draft.
const draftOnlyMsg = "Solo los borradores se editan; regrésalo a borrador primero."

// editorial checks an API create or update of a recipe or note: the status change, that only editors and admins
// write review_note and slug (the server assigns it; on recipes only admins rename it, recipeSlugChange), that authors only edit drafts (otherwise they may only change the status), and, when the record
// enters in_review, what it needs to be reviewed (missing: field → error, sent as a 400 naming the fields).
func editorial(e *core.RecordRequestEvent, missing func(core.App, *core.Record) (validation.Errors, error)) error {
	r, role := e.Record, actorRole(e)
	orig := r.Original() // blank when creating
	from, to := orig.GetString("status"), r.GetString("status")
	if !canTransition(role, from, to) {
		if from == "" {
			return apis.NewForbiddenError("Estado inicial no permitido.", nil)
		}
		return apis.NewForbiddenError("Cambio de estado no permitido: "+from+" → "+to, nil)
	}
	if role != "editor" && role != "admin" {
		if r.GetString("review_note") != orig.GetString("review_note") {
			return apis.NewForbiddenError("Solo un editor escribe las observaciones de revisión.", nil)
		}
		if r.GetString("slug") != orig.GetString("slug") {
			return apis.NewForbiddenError("El slug lo asigna el servidor.", nil)
		}
		if from != "" && from != "draft" && contentChanged(r) {
			return apis.NewForbiddenError(draftOnlyMsg, nil)
		}
	}
	if to == "in_review" && from != "in_review" {
		errs, err := missing(e.App, r)
		if err != nil {
			return err
		}
		if len(errs) > 0 {
			return apis.NewBadRequestError("Faltan datos para enviar a revisión.", errs)
		}
	}
	return nil
}

// slugMaxLen is the recipes.slug field's limit (collections.json).
const slugMaxLen = 220

// recipeSlugChange: only an admin (or superuser) renames a recipe's slug, from the admin drawer; editorial already
// stops authors and readers, this stops editors too. The new slug must already be slugified and free among recipes.
// There are no redirects: the old URL just stops existing (its cache and edge copies are purged, caching.go).
func recipeSlugChange(e *core.RecordRequestEvent) error {
	r := e.Record
	slug := r.GetString("slug")
	if slug == r.Original().GetString("slug") {
		return nil
	}
	if actorRole(e) != "admin" {
		return apis.NewForbiddenError("El slug lo asigna el servidor.", nil)
	}
	if slug == "" || len(slug) > slugMaxLen || slugify(slug) != slug {
		return apis.NewBadRequestError("Slug inválido.", validation.Errors{
			"slug": validation.NewError("invalid_slug", "Usa solo minúsculas, números y guiones.")})
	}
	if other, err := e.App.FindFirstRecordByData("recipes", "slug", slug); err == nil && other.Id != r.Id {
		return apis.NewBadRequestError("Slug repetido.", validation.Errors{
			"slug": validation.NewError("slug_taken", "Ese slug ya lo usa otra receta.")})
	}
	return nil
}

// contentChanged: the request changes something besides the status (color is ignored: derive overwrites it). JSON fields compare by value,
// so resending the same JSON (e.g. nutrition as read) is not a change.
func contentChanged(r *core.Record) bool {
	orig := r.Original()
	for _, f := range r.Collection().Fields {
		name := f.GetName()
		if name == "status" || name == "color" || f.Type() == core.FieldTypeAutodate {
			continue
		}
		a, b := r.GetRaw(name), orig.GetRaw(name)
		if f.Type() == core.FieldTypeJSON {
			a, b = jsonValue(r.GetString(name)), jsonValue(orig.GetString(name))
		}
		if !reflect.DeepEqual(a, b) {
			return true
		}
	}
	return false
}

func jsonValue(s string) any {
	var v any
	if json.Unmarshal([]byte(s), &v) != nil {
		return s
	}
	return v
}

// coverTooBig: covers of up to 2 MB (PRD-13; the web compresses them). The field has the same limit (migration 9c);
// this answers in Spanish before the field's generic message.
func coverTooBig(e *core.RecordRequestEvent) error {
	for _, f := range e.Record.GetUnsavedFiles("cover") {
		if f.Size > 2<<20 {
			return apis.NewBadRequestError("La foto es demasiado grande.", validation.Errors{
				"cover": validation.NewError("validation_file_size_limit", "La foto debe pesar como máximo 2 MB."),
			})
		}
	}
	return nil
}

func hasFile(r *core.Record, field string) bool {
	return r.GetString(field) != "" || len(r.GetUnsavedFiles(field)) > 0
}

var (
	errRequired = validation.NewError("validation_required", "Este dato es obligatorio para enviar a revisión.")
	errLength   = validation.NewError("validation_length_out_of_range", "Debe tener entre 100 y 1000 caracteres.")
)

// recipeMissing: what a recipe needs before review (PRD-07).
func recipeMissing(app core.App, r *core.Record) (validation.Errors, error) {
	errs := validation.Errors{}
	blank := func(field string) bool { return strings.TrimSpace(r.GetString(field)) == "" }
	for _, f := range []string{"title", "ingredients_text", "instructions"} {
		if blank(f) {
			errs[f] = errRequired
		}
	}
	if r.GetInt("servings") < 1 {
		errs["servings"] = validation.NewError("validation_min_less_equal_than_required", "Indica al menos 1 porción.")
	}
	state, _, err := recipeRegion(app, r)
	if err != nil {
		return nil, err
	}
	if state == nil {
		errs["terms"] = validation.NewError("validation_missing_region", "Elige la región de la receta.")
	}
	if !hasFile(r, "cover") {
		errs["cover"] = errRequired
	}
	if blank("shared_by") && !r.GetBool("own_recipe") {
		errs["shared_by"] = validation.NewError("validation_required", "Indica quién te la compartió o marca que es de tu autoría.")
	}
	for _, f := range []string{"sharer_story", "memory"} {
		if n := utf8.RuneCountInString(strings.TrimSpace(r.GetString(f))); n < 100 || n > 1000 {
			errs[f] = errLength
		}
	}
	return errs, nil
}

// recipeRegion: the recipe's state (a region term) and municipality (a region term whose parent is the state), if any.
func recipeRegion(app core.App, r *core.Record) (state, town *core.Record, err error) {
	ids := r.GetStringSlice("terms")
	if len(ids) == 0 {
		return nil, nil, nil
	}
	tax, err := app.FindFirstRecordByData("taxonomies", "key", "region")
	if err != nil {
		return nil, nil, err
	}
	terms, err := app.FindRecordsByIds("terms", ids)
	if err != nil {
		return nil, nil, err
	}
	for _, t := range terms {
		if t.GetString("taxonomy") != tax.Id {
			continue
		}
		if t.GetString("parent") == "" {
			state = cmp.Or(state, t)
		} else {
			town = cmp.Or(town, t)
		}
	}
	if town != nil && (state == nil || state.Id != town.GetString("parent")) {
		if state, err = app.FindRecordById("terms", town.GetString("parent")); err != nil {
			return nil, nil, err
		}
	}
	return state, town, nil
}

// recipeSlug: title-state[-municipality], e.g. "cabrito-al-pastor-nuevo-leon-monterrey", -2, -3… if taken.
func recipeSlug(app core.App, r *core.Record) (string, error) {
	parts := []string{r.GetString("title")}
	state, town, err := recipeRegion(app, r)
	if err != nil {
		return "", err
	}
	for _, t := range []*core.Record{state, town} {
		if t != nil {
			var name map[string]string
			t.UnmarshalJSONField("name", &name)
			parts = append(parts, name["es"])
		}
	}
	return uniqueSlug(app, "recipes", slugify(strings.Join(parts, " ")), "receta", r.Id), nil
}

func slugify(s string) string {
	var b strings.Builder
	dash := false
	for _, r := range norm.NFD.String(strings.ToLower(s)) {
		switch {
		case unicode.Is(unicode.Mn, r): // accents
		case r < 128 && (unicode.IsLetter(r) || unicode.IsDigit(r)):
			b.WriteRune(r)
			dash = false
		case r == 'ñ':
			b.WriteRune('n')
			dash = false
		default:
			if !dash && b.Len() > 0 {
				b.WriteByte('-')
				dash = true
			}
		}
	}
	return strings.TrimSuffix(b.String(), "-")
}

// uniqueSlug: base, or base-2, base-3… if another record of the collection has it.
func uniqueSlug(app core.App, collection, base, fallback, selfId string) string {
	if base == "" {
		base = fallback
	}
	slug := base
	for i := 2; ; i++ {
		r, err := app.FindFirstRecordByData(collection, "slug", slug)
		if err != nil || r.Id == selfId {
			return slug
		}
		slug = base + "-" + strconv.Itoa(i)
	}
}

// setColor: the colour is the cover's (recipecolor), recomputed when the recipe is created or its cover changes;
// whatever color a request sent is replaced. A cover that can't be read leaves it empty and doesn't stop the save.
func setColor(app core.App, r *core.Record) {
	orig := r.Original()
	if !r.IsNew() && len(r.GetUnsavedFiles("cover")) == 0 && r.GetString("cover") == orig.GetString("cover") {
		r.Set("color", orig.GetString("color"))
		return
	}
	color, err := recipecolor.Cover(app, r)
	if err != nil {
		app.Logger().Warn("recipe color: cover not read", "recipe", r.Id, "cover", r.GetString("cover"), "error", err)
	}
	r.Set("color", color)
}

// restoreHiddenUserFields sets role, locale, email_notifications and suspended from the request body: they are hidden
// fields (so no one filters by them, migrations/9i_profile_favorites.go, 9j_mail.go and 9p_user_suspended.go) and PocketBase drops hidden fields from a non-superuser's body (also
// from RequestInfo().Body, so the body is read again). The checks after it decide who may change them, as before.
func restoreHiddenUserFields(e *core.RecordRequestEvent) error {
	if e.HasSuperuserAuth() {
		return nil
	}
	body := map[string]any{}
	if err := e.BindBody(&body); err != nil {
		return err
	}
	for _, name := range []string{"role", "locale", "email_notifications", "suspended"} {
		if v, ok := body[name]; ok {
			e.Record.Set(name, v)
		}
	}
	return nil
}

// deferSlug marks (in memory, never stored) a recipe created by a user through the API: no slug until review.
const deferSlug = "@sobremesaDeferSlug"

func registerRecipeHooks(app core.App) {
	// Users: everyone who signs up is an author; only admins change roles.
	// The site is Spanish-only, so new accounts default to "es".
	app.OnRecordCreate("users").BindFunc(func(e *core.RecordEvent) error {
		if e.Record.GetString("role") == "" {
			e.Record.Set("role", "author")
		}
		if e.Record.GetString("locale") == "" {
			e.Record.Set("locale", "es")
		}
		return e.Next()
	})
	app.OnRecordCreateRequest("users").BindFunc(func(e *core.RecordRequestEvent) error {
		if err := restoreHiddenUserFields(e); err != nil {
			return e.InternalServerError("", err)
		}
		if !e.HasSuperuserAuth() {
			e.Record.Set("role", "author")
		}
		return e.Next()
	})
	app.OnRecordUpdateRequest("users").BindFunc(func(e *core.RecordRequestEvent) error {
		if err := restoreHiddenUserFields(e); err != nil {
			return e.InternalServerError("", err)
		}
		if e.Record.GetString("role") != e.Record.Original().GetString("role") && actorRole(e) != "admin" {
			return apis.NewForbiddenError("Solo un admin puede cambiar roles.", nil)
		}
		return e.Next()
	})

	// Recipes: workflow checks on API requests.
	app.OnRecordCreateRequest("recipes").BindFunc(func(e *core.RecordRequestEvent) error {
		if e.Record.GetString("status") == "" {
			e.Record.Set("status", "draft")
		}
		if err := cmp.Or(editorial(e, recipeMissing), recipeSlugChange(e), coverTooBig(e)); err != nil {
			return err
		}
		if !e.HasSuperuserAuth() {
			e.Record.SetRaw(deferSlug, true) // the worker (importer) and the dashboard act as superusers
		}
		return e.Next()
	})
	app.OnRecordUpdateRequest("recipes").BindFunc(func(e *core.RecordRequestEvent) error {
		if err := cmp.Or(editorial(e, recipeMissing), recipeSlugChange(e), coverTooBig(e)); err != nil {
			return err
		}
		return e.Next()
	})

	// Recipes: derived fields on every save (API, worker or dashboard).
	// Slug: fixed once set. Recipes written on the platform get title-state[-municipality] when first sent to review
	// or published; everything else (importer, dashboard, older recipes) gets the title's when created, as before.
	derive := func(e *core.RecordEvent) error {
		r := e.Record
		if r.GetString("slug") == "" {
			if s := r.GetString("status"); s == "in_review" || s == "published" {
				slug, err := recipeSlug(e.App, r)
				if err != nil {
					return err
				}
				r.Set("slug", slug)
			} else if r.IsNew() && !r.GetBool(deferSlug) {
				r.Set("slug", uniqueSlug(e.App, "recipes", slugify(r.GetString("title")), "receta", r.Id))
			}
		}
		if r.GetString("status") == "published" {
			r.Set("review_note", "")
		}
		var lines []IngredientLine
		if err := r.UnmarshalJSONField("ingredient_lines", &lines); err == nil {
			r.Set("ingredients", linkedIngredients(lines))
		}
		if r.GetString("status") == "published" && r.GetDateTime("published_at").IsZero() {
			r.Set("published_at", time.Now())
		}
		if err := nutrition.Apply(e.App, r); err != nil {
			return err
		}
		setColor(e.App, r)
		return e.Next()
	}
	app.OnRecordCreate("recipes").BindFunc(derive)
	app.OnRecordUpdate("recipes").BindFunc(derive)

	// An editor added an ingredient or fixed its names, values or units: link the lines it now names
	// ("machaca" once it's an alias) and refresh the automatic estimates that use it.
	// ponytail: scans every recipe per catalog edit; fine for thousands, filter by text first past that.
	refreshCatalog := func(e *core.RecordEvent) error {
		if err := e.Next(); err != nil {
			return err
		}
		m, err := nutrition.CatalogMatcher(e.App)
		if err != nil {
			return err
		}
		recipes, err := e.App.FindAllRecords("recipes")
		if err != nil {
			return err
		}
		for _, r := range recipes {
			uses := slices.Contains(r.GetStringSlice("ingredients"), e.Record.Id) && !r.GetBool("nutrition_manual")
			if nutrition.LinkLines(r, m) || uses {
				if err := e.App.Save(r); err != nil { // the derive hook recomputes
					e.App.Logger().Error("nutrition refresh failed", "recipe", r.Id, "error", err)
				}
			}
		}
		return nil
	}
	app.OnRecordAfterCreateSuccess("ingredients").BindFunc(refreshCatalog)
	app.OnRecordAfterUpdateSuccess("ingredients").BindFunc(refreshCatalog)

	app.OnRecordCreate("imports").BindFunc(func(e *core.RecordEvent) error {
		e.Record.Set("status", "pending")
		return e.Next()
	})
}
