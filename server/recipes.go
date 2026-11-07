package main

import (
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode"

	"github.com/labnl/sobremesa/server/nutrition"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"golang.org/x/text/unicode/norm"
)

// Editorial workflow. Editors and admins may move a recipe to any status;
// authors only along these edges ("" = creating).
var authorTransitions = map[string][]string{
	"":          {"draft", "in_review"},
	"draft":     {"in_review"},
	"in_review": {"draft"},
	"published": {"archived"},
	"archived":  {"draft"},
}

func canTransition(role, from, to string) bool {
	if from == to || role == "editor" || role == "admin" {
		return true
	}
	return role == "author" && slices.Contains(authorTransitions[from], to)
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
		if !e.HasSuperuserAuth() {
			e.Record.Set("role", "author")
		}
		return e.Next()
	})
	app.OnRecordUpdateRequest("users").BindFunc(func(e *core.RecordRequestEvent) error {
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
		if !canTransition(actorRole(e), "", e.Record.GetString("status")) {
			return apis.NewForbiddenError("Estado inicial no permitido.", nil)
		}
		return e.Next()
	})
	app.OnRecordUpdateRequest("recipes").BindFunc(func(e *core.RecordRequestEvent) error {
		from, to := e.Record.Original().GetString("status"), e.Record.GetString("status")
		if !canTransition(actorRole(e), from, to) {
			return apis.NewForbiddenError("Cambio de estado no permitido: "+from+" → "+to, nil)
		}
		return e.Next()
	})

	// Recipes: derived fields on every save (API, worker or dashboard).
	derive := func(e *core.RecordEvent) error {
		r := e.Record
		if r.GetString("slug") == "" {
			r.Set("slug", uniqueSlug(e.App, "recipes", slugify(r.GetString("title")), "receta", r.Id))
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
