package main

import (
	"cmp"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"slices"
	"strings"

	"github.com/pocketbase/dbx"
	validation "github.com/pocketbase/ozzo-validation/v4"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/router"
)

// Recipe and user administration (PRD-25, issue #155). Admins only: lists with stats and counts that the collection
// API can't sort or add up, and batch actions. A person's role and suspension also change with a normal PATCH of the
// users record (its updateRule lets admins); the hooks here guard both paths.

func registerAdminHooks(app core.App) {
	app.OnRecordUpdateRequest("users").BindFunc(func(e *core.RecordRequestEvent) error {
		r, orig := e.Record, e.Record.Original()
		if r.GetBool("suspended") != orig.GetBool("suspended") && actorRole(e) != "admin" {
			return apis.NewForbiddenError("Solo un admin suspende o reactiva cuentas.", nil)
		}
		if e.Auth != nil {
			if msg := selfLockout(e.Auth.Id, r); msg != "" {
				return apis.NewBadRequestError(msg, nil)
			}
		}
		return e.Next()
	})
	// Every save (API, batch, dashboard): suspending ends the person's open sessions (new tokenKey); the authRule
	// (migrations/9p_user_suspended.go) refuses new ones.
	app.OnRecordUpdate("users").BindFunc(func(e *core.RecordEvent) error {
		if e.Record.GetBool("suspended") && !e.Record.Original().GetBool("suspended") {
			e.Record.RefreshTokenKey()
		}
		return e.Next()
	})
	// The authRule alone answers a generic 403; with the right credentials a suspended person is told why (the web
	// shows the contact email). A wrong password or unknown identity keeps PocketBase's generic 400, so nothing tells
	// whether an account exists or is suspended. OTP and MFA are disabled (mail_test.go).
	// PocketBase checks the password once (a second bcrypt here would make a suspended account measurably slower):
	// a wrong one is its 400; a right one reaches the authRule, whose 403 comes before any token is sent or auth
	// hook runs, and is the only 403 of this request for a users record.
	app.OnRecordAuthWithPasswordRequest("users").BindFunc(func(e *core.RecordAuthWithPasswordRequestEvent) error {
		err := e.Next()
		var apiErr *router.ApiError
		if isSuspended(e.Record) && errors.As(err, &apiErr) && apiErr.Status == http.StatusForbidden {
			return errSuspended()
		}
		return err
	})
	// Here the provider already vouched for the person; a new account can't be suspended yet.
	app.OnRecordAuthWithOAuth2Request("users").BindFunc(func(e *core.RecordAuthWithOAuth2RequestEvent) error {
		if !e.IsNewRecord && isSuspended(e.Record) {
			return errSuspended()
		}
		return e.Next()
	})
}

// isSuspended: u exists, is suspended and not cancelled (a cancelled account gets the generic answer).
func isSuspended(u *core.Record) bool {
	return u != nil && u.GetBool("suspended") && !u.GetBool("deleted")
}

func errSuspended() error {
	const msg = "Tu cuenta está suspendida."
	return apis.NewForbiddenError(msg, map[string]validation.Error{"account": validation.NewError("account_suspended", msg)})
}

// selfLockout: why the admin signed in as selfId may not save r (suspending themselves or dropping their own admin
// role), or "".
func selfLockout(selfId string, r *core.Record) string {
	if r.Id != selfId {
		return ""
	}
	if r.GetBool("suspended") && !r.Original().GetBool("suspended") {
		return "No puedes suspender tu propia cuenta."
	}
	if r.Original().GetString("role") == "admin" && r.GetString("role") != "admin" {
		return "No puedes quitarte el rol de admin."
	}
	return ""
}

// listPage reads page (≥ 1) and perPage (1–100, 25 by default).
func listPage(e *core.RequestEvent) (page, perPage int) {
	q := e.Request.URL.Query()
	return max(1, atoiOr(q.Get("page"), 1)), min(100, max(1, atoiOr(q.Get("perPage"), 25)))
}

// likeAny: some of cols contains s, with % and _ taken literally. dbx.Like escapes them but SQLite needs the ESCAPE
// clause to honour the backslash.
func likeAny(s string, cols ...string) dbx.Expression {
	q := "%" + strings.NewReplacer(`\`, `\\`, "%", `\%`, "_", `\_`).Replace(s) + "%"
	parts := make([]string, len(cols))
	for i, c := range cols {
		parts[i] = c + ` LIKE {:q} ESCAPE '\'`
	}
	return dbx.NewExp("("+strings.Join(parts, " OR ")+")", dbx.Params{"q": q})
}

// adminSort maps ?sort= (a key, "-" first for descending) to an ORDER BY; "" if the key isn't allowed.
func adminSort(sort string, columns map[string]string) string {
	col := columns[strings.TrimPrefix(sort, "-")]
	if col == "" {
		return ""
	}
	if strings.HasPrefix(sort, "-") {
		return col + " DESC"
	}
	return col + " ASC"
}

func pageResponse(e *core.RequestEvent, items any, page, perPage, total int) error {
	return e.JSON(http.StatusOK, map[string]any{"items": items, "page": page, "perPage": perPage,
		"totalItems": total, "totalPages": (total + perPage - 1) / perPage})
}

type adminAuthor struct {
	Id     string `json:"id"`
	Name   string `json:"name"`
	Avatar string `json:"avatar"`
}

type adminTerm struct {
	Id       string            `json:"id"`
	Name     map[string]string `json:"name"`
	Taxonomy string            `json:"taxonomy"`
}

type adminRecipe struct {
	Id          string       `db:"id" json:"id"`
	Slug        string       `db:"slug" json:"slug"`
	Title       string       `db:"title" json:"title"`
	Cover       string       `db:"cover" json:"cover"`
	Status      string       `db:"status" json:"status"`
	AuthorId    string       `db:"author" json:"-"`
	AuthorName  *string      `db:"author_name" json:"-"`
	AuthorPhoto *string      `db:"author_avatar" json:"-"`
	TermIds     string       `db:"terms" json:"-"`
	Updated     string       `db:"updated" json:"updated"`
	Impressions int          `db:"impressions" json:"impressions"`
	Views       int          `db:"views" json:"views"`
	Likes       int          `db:"likes" json:"likes"`
	Saves       int          `db:"saves" json:"saves"`
	Memories    int          `db:"memories" json:"memories"`
	Author      *adminAuthor `db:"-" json:"author"`
	Terms       []adminTerm  `db:"-" json:"terms"`
}

var recipeSorts = map[string]string{"title": "LOWER(r.title)", "updated": "r.updated", "views": "views", "likes": "likes"}

// adminListStatuses: ?status= of the admin recipe list → the statuses it shows. Drafts never: they are their author's
// work in progress (PRD-25, "Privacidad"); archived ones only when asked for.
var adminListStatuses = map[string][]any{
	"":          {"in_review", "published"},
	"in_review": {"in_review"},
	"published": {"published"},
	"archived":  {"archived"},
}

// GET /api/sobremesa/admin/recipes → every recipe but drafts, any author, with its stats totals. See docs/api.md.
func adminRecipesHandler(e *core.RequestEvent) error {
	if !isAdmin(e) {
		return e.ForbiddenError("Solo un admin administra las recetas.", nil)
	}
	q := e.Request.URL.Query()
	page, perPage := listPage(e)
	order := adminSort(cmp.Or(q.Get("sort"), "-updated"), recipeSorts)
	if order == "" {
		return e.BadRequestError("sort debe ser title, updated, views o likes, con - delante para descendente.", nil)
	}
	statuses, ok := adminListStatuses[q.Get("status")]
	if !ok {
		return e.BadRequestError("Estado no válido.", nil)
	}
	where := dbx.And(dbx.In("r.status", statuses...))
	if s := strings.TrimSpace(q.Get("q")); s != "" {
		where = dbx.And(where, likeAny(s, "r.title", "u.name"))
	}
	if s := q.Get("author"); s != "" {
		where = dbx.And(where, dbx.HashExp{"r.author": s})
	}
	for i, t := range strings.Split(q.Get("terms"), ",") { // every chosen term
		if t = strings.TrimSpace(t); t != "" {
			p := fmt.Sprintf("term%d", i)
			where = dbx.And(where, dbx.NewExp("EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid(r.terms) THEN r.terms ELSE '[]' END) j WHERE j.value = {:"+p+"})", dbx.Params{p: t}))
		}
	}
	base := func() *dbx.SelectQuery {
		return e.App.DB().Select().From("recipes r").
			LeftJoin("users u", dbx.NewExp("u.id = r.author")).
			LeftJoin("stats s", dbx.NewExp("s.target = 'recipes/' || r.id")).
			Where(where)
	}
	var total int
	if err := base().Select("COUNT(*)").Row(&total); err != nil {
		return e.InternalServerError("", err)
	}
	rows := []*adminRecipe{}
	err := base().Select("r.id", "r.slug", "r.title", "r.cover", "r.status", "r.author", "r.terms", "r.updated",
		"u.name AS author_name", "u.avatar AS author_avatar",
		"COALESCE(s.impressions, 0) AS impressions", "COALESCE(s.views, 0) AS views", "COALESCE(s.likes, 0) AS likes",
		"COALESCE(b.n, 0) AS saves", "COALESCE(n.n, 0) AS memories").
		LeftJoin("(SELECT target, COUNT(*) AS n FROM bookmarks WHERE target LIKE 'recipes/%' GROUP BY target) b", dbx.NewExp("b.target = 'recipes/' || r.id")).
		LeftJoin("(SELECT recipe, COUNT(*) AS n FROM notes WHERE recipe != '' GROUP BY recipe) n", dbx.NewExp("n.recipe = r.id")).
		OrderBy(order, "r.id").Offset(int64((page - 1) * perPage)).Limit(int64(perPage)).All(&rows)
	if err != nil {
		return e.InternalServerError("", err)
	}

	termIds := []string{}
	lists := make([][]string, len(rows))
	for i, r := range rows {
		json.Unmarshal([]byte(r.TermIds), &lists[i]) // a malformed list shows no terms
		termIds = append(termIds, lists[i]...)
	}
	terms, err := e.App.FindRecordsByIds("terms", termIds)
	if err != nil {
		return e.InternalServerError("", err)
	}
	byId := map[string]adminTerm{}
	for _, t := range terms {
		at := adminTerm{Id: t.Id, Taxonomy: t.GetString("taxonomy")}
		t.UnmarshalJSONField("name", &at.Name)
		byId[t.Id] = at
	}
	for i, r := range rows {
		r.Terms = []adminTerm{}
		for _, id := range lists[i] {
			if t, ok := byId[id]; ok {
				r.Terms = append(r.Terms, t)
			}
		}
		if r.AuthorName != nil { // nil: the author no longer exists
			r.Author = &adminAuthor{Id: r.AuthorId, Name: *r.AuthorName, Avatar: deref(r.AuthorPhoto)}
		}
	}
	return pageResponse(e, rows, page, perPage, total)
}

type adminUser struct {
	Id        string `db:"id" json:"id"`
	Name      string `db:"name" json:"name"`
	Email     string `db:"email" json:"email"`
	Avatar    string `db:"avatar" json:"avatar"`
	Role      string `db:"role" json:"role"`
	Suspended bool   `db:"suspended" json:"suspended"`
	Deleted   bool   `db:"deleted" json:"deleted"`
	Verified  bool   `db:"verified" json:"verified"`
	Created   string `db:"created" json:"created"`
	Recipes   int    `db:"recipes" json:"recipes"`
	Memories  int    `db:"memories" json:"memories"`
}

var userSorts = map[string]string{"name": "LOWER(u.name)", "email": "u.email", "created": "u.created"}

// userStates: ?status= → its condition. A cancelled account (deleted) counts only as cancelled.
var userStates = map[string]dbx.Expression{
	"active":    dbx.HashExp{"u.deleted": false, "u.suspended": false},
	"suspended": dbx.HashExp{"u.deleted": false, "u.suspended": true},
	"deleted":   dbx.HashExp{"u.deleted": true},
}

// GET /api/sobremesa/admin/users → every person with role, state and how many recipes and memories they wrote.
func adminUsersHandler(e *core.RequestEvent) error {
	if !isAdmin(e) {
		return e.ForbiddenError("Solo un admin administra las cuentas.", nil)
	}
	q := e.Request.URL.Query()
	page, perPage := listPage(e)
	order := adminSort(cmp.Or(q.Get("sort"), "-created"), userSorts)
	if order == "" {
		return e.BadRequestError("sort debe ser name, email o created, con - delante para descendente.", nil)
	}
	where := dbx.And()
	if s := strings.TrimSpace(q.Get("q")); s != "" {
		where = dbx.And(where, likeAny(s, "u.name", "u.email"))
	}
	if s := q.Get("role"); s != "" {
		where = dbx.And(where, dbx.HashExp{"u.role": s})
	}
	if s := q.Get("status"); s != "" {
		cond, ok := userStates[s]
		if !ok {
			return e.BadRequestError("status debe ser active, suspended o deleted.", nil)
		}
		where = dbx.And(where, cond)
	}
	base := func() *dbx.SelectQuery { return e.App.DB().Select().From("users u").Where(where) }
	var total int
	if err := base().Select("COUNT(*)").Row(&total); err != nil {
		return e.InternalServerError("", err)
	}
	rows := []*adminUser{}
	err := base().Select("u.id", "u.name", "u.email", "u.avatar", "u.role", "u.suspended", "u.deleted", "u.verified", "u.created",
		"COALESCE(r.n, 0) AS recipes", "COALESCE(n.n, 0) AS memories").
		LeftJoin("(SELECT author, COUNT(*) AS n FROM recipes GROUP BY author) r", dbx.NewExp("r.author = u.id")).
		LeftJoin("(SELECT author, COUNT(*) AS n FROM notes GROUP BY author) n", dbx.NewExp("n.author = u.id")).
		OrderBy(order, "u.id").Offset(int64((page - 1) * perPage)).Limit(int64(perPage)).All(&rows)
	if err != nil {
		return e.InternalServerError("", err)
	}
	return pageResponse(e, rows, page, perPage, total)
}

type batchBody struct {
	Ids    []string `json:"ids"`
	Action string   `json:"action"`
	Value  string   `json:"value"`
}

type batchFailure struct {
	Id    string `json:"id"`
	Error string `json:"error"`
}

// readBatch: the body, with 1 to 100 distinct ids.
func readBatch(e *core.RequestEvent) (batchBody, error) {
	var b batchBody
	if err := e.BindBody(&b); err != nil {
		return b, e.BadRequestError("", err)
	}
	slices.Sort(b.Ids)
	b.Ids = slices.Compact(b.Ids)
	if len(b.Ids) == 0 || len(b.Ids) > 100 || slices.Contains(b.Ids, "") {
		return b, e.BadRequestError("Se esperan de 1 a 100 ids.", nil)
	}
	return b, nil
}

// runBatch applies change to each record of collection and saves it with the normal model hooks (derived fields,
// search index, caches, realtime); change returns why a record can't take it. Records that end unchanged aren't saved.
func runBatch(e *core.RequestEvent, collection string, ids []string, change func(*core.Record) string) error {
	ok, failed := []string{}, []batchFailure{}
	for _, id := range ids {
		r, err := e.App.FindRecordById(collection, id)
		if err != nil {
			failed = append(failed, batchFailure{id, notFoundMsg})
			continue
		}
		if msg := change(r); msg != "" {
			failed = append(failed, batchFailure{id, msg})
			continue
		}
		if !recordChanged(r) {
			ok = append(ok, id)
			continue
		}
		if err := e.App.Save(r); err != nil {
			failed = append(failed, batchFailure{id, err.Error()})
			continue
		}
		ok = append(ok, id)
	}
	return e.JSON(http.StatusOK, map[string]any{"ok": ok, "failed": failed})
}

// notFoundMsg: a batch id that doesn't exist, or that the admin may not see (a draft).
const notFoundMsg = "No existe."

// recordChanged: some field differs from the stored record.
func recordChanged(r *core.Record) bool {
	orig := r.Original()
	for _, f := range r.Collection().Fields {
		if fmt.Sprint(r.GetRaw(f.GetName())) != fmt.Sprint(orig.GetRaw(f.GetName())) {
			return true
		}
	}
	return false
}

var recipeStatuses = []string{"draft", "in_review", "published", "archived"}

// POST /api/sobremesa/admin/recipes/batch {ids, action: status | add_term | remove_term | author, value}
// → {ok: [ids], failed: [{id, error}]}. There is no delete: archiving is the only way out. Drafts fail as missing
// ids; sending a recipe to draft is allowed (it then leaves the list).
func adminRecipesBatchHandler(e *core.RequestEvent) error {
	if !isAdmin(e) {
		return e.ForbiddenError("Solo un admin administra las recetas.", nil)
	}
	b, err := readBatch(e)
	if err != nil {
		return err
	}
	var change func(*core.Record) string
	switch b.Action {
	case "status":
		if !slices.Contains(recipeStatuses, b.Value) {
			return e.BadRequestError("El estado debe ser draft, in_review, published o archived.", nil)
		}
		change = func(r *core.Record) string {
			from := r.GetString("status")
			r.Set("status", b.Value)
			// what a recipe needs to be reviewed, it also needs to be published
			if (b.Value == "in_review" || b.Value == "published") && from != b.Value {
				errs, err := recipeMissing(e.App, r)
				if err != nil {
					return err.Error()
				}
				if len(errs) > 0 {
					fields := make([]string, 0, len(errs))
					for f := range errs {
						fields = append(fields, f)
					}
					slices.Sort(fields)
					return "Faltan datos: " + strings.Join(fields, ", ") + "."
				}
			}
			return ""
		}
	case "add_term", "remove_term":
		if _, err := e.App.FindRecordById("terms", b.Value); err != nil {
			return e.BadRequestError("No existe ese término.", nil)
		}
		change = func(r *core.Record) string {
			if b.Action == "add_term" {
				r.Set("terms+", b.Value)
			} else {
				r.Set("terms-", b.Value)
			}
			return ""
		}
	case "author":
		u, err := e.App.FindRecordById("users", b.Value)
		if err != nil || u.GetBool("deleted") || u.GetBool("suspended") {
			return e.BadRequestError("La autora o el autor debe ser una cuenta activa.", nil)
		}
		change = func(r *core.Record) string {
			r.Set("author", u.Id)
			return ""
		}
	default:
		return e.BadRequestError("action debe ser status, add_term, remove_term o author.", nil)
	}
	return runBatch(e, "recipes", b.Ids, func(r *core.Record) string {
		if r.GetString("status") == "draft" { // never listed, so never acted on: answered as if it didn't exist
			return notFoundMsg
		}
		return change(r)
	})
}

var userRoles = []string{"reader", "author", "editor", "admin"}

// POST /api/sobremesa/admin/users/batch {ids, action: role | suspend | unsuspend, value (the role)}
// → {ok: [ids], failed: [{id, error}]}. The admin's own account can't be suspended or lose the admin role.
func adminUsersBatchHandler(e *core.RequestEvent) error {
	if !isAdmin(e) {
		return e.ForbiddenError("Solo un admin administra las cuentas.", nil)
	}
	b, err := readBatch(e)
	if err != nil {
		return err
	}
	var set func(*core.Record)
	switch b.Action {
	case "role":
		if !slices.Contains(userRoles, b.Value) {
			return e.BadRequestError("El rol debe ser reader, author, editor o admin.", nil)
		}
		set = func(u *core.Record) { u.Set("role", b.Value) }
	case "suspend", "unsuspend":
		set = func(u *core.Record) { u.Set("suspended", b.Action == "suspend") }
	default:
		return e.BadRequestError("action debe ser role, suspend o unsuspend.", nil)
	}
	return runBatch(e, "users", b.Ids, func(u *core.Record) string {
		set(u)
		if e.Auth != nil {
			return selfLockout(e.Auth.Id, u)
		}
		return ""
	})
}

func deref(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}
