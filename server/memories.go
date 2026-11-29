package main

import (
	"encoding/base64"
	"encoding/json"
	"net/http"
	"slices"
	"strings"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

// GET /api/sobremesa/memories?recipe=<slug>&kind=<kind>&slug=<note slug>&author=<user id>&before=<cursor>&page=N&limit=20
// Published notes of published recipes (recipe-less notes never show), newest first, for the recipe albums
// (PRD-11) and the profiles (PRD-17). Each one carries its media, recipe, counters, the signature to show (or the
// author's name) and the author's id, without the author's record. One query per kind of data, not per note.
// Pages go by cursor (before) or by number (page, which adds the totals); not both.
//
//	{ items: [memoryItem], next: "<cursor>" | null, summary?: {memories, people},  // summary only with recipe
//	  page?, totalPages?, totalItems? }                                            // only with page

var memoryKinds = []string{"memory", "poem", "quote", "photo_set", "illustration_set", "video", "audio", "story"}

type memoryRecipe struct {
	Id    string `json:"id"`
	Slug  string `json:"slug"`
	Title string `json:"title"`
}

type memoryMedia struct {
	Id          string `db:"id" json:"id"`
	Note        string `db:"note" json:"-"`
	File        string `db:"file" json:"file"`
	Url         string `db:"-" json:"url"`
	Title       string `db:"title" json:"title"`
	Alt         string `db:"alt" json:"alt"`
	Description string `db:"description" json:"description"`
	Sort        int    `db:"sort" json:"sort"`
}

type memoryStats struct {
	Likes int `json:"likes"`
	Views int `json:"views"`
}

type memoryItem struct {
	Id          string          `json:"id"`
	Slug        string          `json:"slug"`
	Kind        string          `json:"kind"`
	Title       string          `json:"title"`
	Body        string          `json:"body"`
	Attribution string          `json:"attribution"`
	Signature   string          `json:"signature"`
	Author      string          `json:"author"` // the users id, for the link to the profile; "" for a cancelled account
	PublishedAt string          `json:"published_at"`
	Embeds      json.RawMessage `json:"embeds"`
	Recipe      memoryRecipe    `json:"recipe"`
	Media       []memoryMedia   `json:"media"`
	Stats       memoryStats     `json:"stats"`
	Liked       *bool           `json:"liked,omitempty"` // with a session or X-Visitor
	Saved       *bool           `json:"saved,omitempty"` // with a session
}

type memoryRow struct {
	Id          string `db:"id"`
	Slug        string `db:"slug"`
	Kind        string `db:"kind"`
	Title       string `db:"title"`
	Body        string `db:"body"`
	Attribution string `db:"attribution"`
	Signature   string `db:"signature"`
	PublishedAt string `db:"published_at"`
	Embeds      string `db:"embeds"`
	Author      string `db:"author"`
	AuthorName  string `db:"author_name"`
	Deleted     bool   `db:"author_deleted"`
	RecipeId    string `db:"recipe_id"`
	RecipeSlug  string `db:"recipe_slug"`
	RecipeTitle string `db:"recipe_title"`
}

// The cursor is the last item's published_at and id: the order is (published_at, id) descending, so ties
// on published_at still page without duplicates or gaps.
func memoryCursor(publishedAt, id string) string {
	return base64.RawURLEncoding.EncodeToString([]byte(publishedAt + "|" + id))
}

func parseMemoryCursor(s string) (publishedAt, id string, ok bool) {
	b, err := base64.RawURLEncoding.DecodeString(s)
	if err != nil {
		return "", "", false
	}
	publishedAt, id, ok = strings.Cut(string(b), "|")
	return publishedAt, id, ok && id != ""
}

func memoriesHandler(e *core.RequestEvent) error {
	app := e.App
	qp := e.Request.URL.Query()
	limit := min(50, max(1, atoiOr(qp.Get("limit"), 20)))

	where := []dbx.Expression{dbx.NewExp(`n.status = 'published' AND r.status = 'published'`)}

	var recipe *core.Record
	if slug := qp.Get("recipe"); slug != "" {
		r, err := app.FindFirstRecordByData("recipes", "slug", slug)
		if err != nil || r.GetString("status") != "published" {
			return e.NotFoundError("", err)
		}
		recipe = r
		where = append(where, dbx.NewExp("n.recipe = {:recipe}", dbx.Params{"recipe": r.Id}))
	}
	if kind := qp.Get("kind"); kind != "" {
		if !slices.Contains(memoryKinds, kind) {
			return e.BadRequestError("kind debe ser uno de: "+strings.Join(memoryKinds, ", ")+".", nil)
		}
		where = append(where, dbx.NewExp("n.kind = {:kind}", dbx.Params{"kind": kind}))
	}
	noteSlug := qp.Get("slug")
	if noteSlug != "" {
		where = append(where, dbx.NewExp("n.slug = {:slug}", dbx.Params{"slug": noteSlug}))
	}
	if author := qp.Get("author"); author != "" {
		where = append(where, dbx.NewExp("n.author = {:author}", dbx.Params{"author": author}))
	}
	before, byPage := qp.Get("before"), qp.Has("page")
	if before != "" && byPage {
		return e.BadRequestError("Usa before o page, no los dos.", nil)
	}
	if before != "" {
		pa, id, ok := parseMemoryCursor(before)
		if !ok {
			return e.BadRequestError("Cursor before inválido.", nil)
		}
		where = append(where, dbx.NewExp("(n.published_at < {:pa} OR (n.published_at = {:pa} AND n.id < {:id}))",
			dbx.Params{"pa": pa, "id": id}))
	}

	q := app.DB().Select("n.id", "n.slug", "n.kind", "n.title", "n.body", "n.attribution", "n.signature", "n.published_at",
		"n.embeds", "n.author", "u.name AS author_name", "COALESCE(u.deleted, FALSE) AS author_deleted", "r.id AS recipe_id", "r.slug AS recipe_slug", "r.title AS recipe_title").
		From("notes n").
		InnerJoin("recipes r", dbx.NewExp("r.id = n.recipe")).
		LeftJoin("users u", dbx.NewExp("u.id = n.author")).
		Where(dbx.And(where...)).
		OrderBy("n.published_at DESC", "n.id DESC").
		Limit(int64(limit + 1))
	page, total := max(1, atoiOr(qp.Get("page"), 1)), 0
	if byPage {
		q.Offset(int64((page - 1) * limit))
		if err := app.DB().Select("COUNT(*)").From("notes n").InnerJoin("recipes r", dbx.NewExp("r.id = n.recipe")).
			Where(dbx.And(where...)).Row(&total); err != nil {
			return e.InternalServerError("", err)
		}
	}

	rows := []memoryRow{}
	if err := q.All(&rows); err != nil {
		return e.InternalServerError("", err)
	}
	if noteSlug != "" && len(rows) == 0 {
		return e.NotFoundError("", nil)
	}
	var next any
	if len(rows) > limit {
		rows = rows[:limit]
		last := rows[limit-1]
		next = memoryCursor(last.PublishedAt, last.Id)
	}

	items, err := memoryItems(e, rows)
	if err != nil {
		return e.InternalServerError("", err)
	}
	out := map[string]any{"items": items, "next": next}
	if byPage {
		out["page"], out["totalPages"], out["totalItems"] = page, (total+limit-1)/limit, total
	}
	if recipe != nil {
		summary := struct {
			Memories int `db:"memories" json:"memories"`
			People   int `db:"people" json:"people"`
		}{}
		if err := app.DB().NewQuery(`SELECT COUNT(*) AS memories, COUNT(DISTINCT author) AS people FROM notes
			WHERE recipe = {:r} AND status = 'published'`).Bind(dbx.Params{"r": recipe.Id}).One(&summary); err != nil {
			return e.InternalServerError("", err)
		}
		out["summary"] = summary
	}
	return e.JSON(http.StatusOK, out)
}

// memoryItems adds media, counters and the caller's heart and bookmark to the rows, in one query each.
func memoryItems(e *core.RequestEvent, rows []memoryRow) ([]memoryItem, error) {
	items := make([]memoryItem, len(rows))
	if len(rows) == 0 {
		return items, nil
	}
	app := e.App
	ids, targets := make([]any, len(rows)), make([]any, len(rows))
	byTarget := map[string]*memoryItem{}
	for i, r := range rows {
		embeds := json.RawMessage(r.Embeds)
		if !json.Valid(embeds) || r.Embeds == "null" {
			embeds = json.RawMessage("[]")
		}
		sig := r.Signature
		if strings.TrimSpace(sig) == "" {
			sig = r.AuthorName
		}
		author := r.Author
		if r.Deleted {
			author = "" // a cancelled account (account.go) has no profile to link to; its name is already Invitadx
		}
		items[i] = memoryItem{Id: r.Id, Slug: r.Slug, Kind: r.Kind, Title: r.Title, Body: r.Body, Attribution: r.Attribution,
			Signature: sig, Author: author, PublishedAt: r.PublishedAt, Embeds: embeds,
			Recipe: memoryRecipe{Id: r.RecipeId, Slug: r.RecipeSlug, Title: r.RecipeTitle}, Media: []memoryMedia{}}
		ids[i], targets[i] = r.Id, "notes/"+r.Id
		byTarget["notes/"+r.Id] = &items[i]
	}

	mediaCol, err := app.FindCollectionByNameOrId("media")
	if err != nil {
		return nil, err
	}
	media := []memoryMedia{}
	if err := app.DB().Select("id", "note", "file", "title", "alt", "description", "sort").From("media").
		Where(dbx.In("note", ids...)).OrderBy("sort", "id").All(&media); err != nil {
		return nil, err
	}
	for _, m := range media {
		m.Url = "/api/files/" + mediaCol.Id + "/" + m.Id + "/" + m.File
		it := byTarget["notes/"+m.Note]
		it.Media = append(it.Media, m)
	}

	stats := []statsRow{}
	if err := app.DB().Select("target", "views", "likes").From("stats").Where(dbx.In("target", targets...)).All(&stats); err != nil {
		return nil, err
	}
	for _, s := range stats {
		byTarget[s.Target].Stats = memoryStats{Likes: s.Likes, Views: s.Views}
	}

	if who := visitor(e); who != "" {
		liked := []string{}
		if err := app.DB().Select("target").From("likes").Where(dbx.HashExp{"liker": who}).
			AndWhere(dbx.In("target", targets...)).Column(&liked); err != nil {
			return nil, err
		}
		for i := range items {
			items[i].Liked = new(slices.Contains(liked, "notes/"+items[i].Id))
		}
	}
	if e.Auth != nil && e.Auth.Collection().Name == "users" {
		saved := []string{}
		if err := app.DB().Select("target").From("bookmarks").Where(dbx.HashExp{"user": e.Auth.Id}).
			AndWhere(dbx.In("target", targets...)).Column(&saved); err != nil {
			return nil, err
		}
		for i := range items {
			items[i].Saved = new(slices.Contains(saved, "notes/"+items[i].Id))
		}
	}
	return items, nil
}

// GET /api/sobremesa/likes/mine?type=recipes|notes&page=1 → {items: [{target, id, day}], page, totalPages}
// The signed-in user's hearts, 25 per page, skipping what is no longer published (notes: also their recipe,
// as in /memories) or no longer exists. likes has no timestamp: newest day first, then latest inserted (rowid).
const likesPerPage = 25

func myLikesHandler(e *core.RequestEvent) error {
	if e.Auth == nil || e.Auth.Collection().Name != "users" {
		return e.UnauthorizedError("", nil)
	}
	qp := e.Request.URL.Query()
	var join dbx.Expression
	switch qp.Get("type") {
	case "recipes":
		join = dbx.NewExp(`l.target = 'recipes/' || c.id AND c.status = 'published'`)
	case "notes":
		join = dbx.NewExp(`l.target = 'notes/' || c.id AND c.status = 'published' AND EXISTS
			(SELECT 1 FROM recipes r WHERE r.id = c.recipe AND r.status = 'published')`)
	default:
		return e.BadRequestError("type debe ser recipes o notes.", nil)
	}
	page := max(1, atoiOr(qp.Get("page"), 1))
	who := dbx.HashExp{"l.liker": "u:" + e.Auth.Id}
	base := func() *dbx.SelectQuery {
		return e.App.DB().Select().From("likes l").InnerJoin(qp.Get("type")+" c", join).Where(who)
	}

	var total int
	if err := base().Select("COUNT(*)").Row(&total); err != nil {
		return e.InternalServerError("", err)
	}
	items := []struct {
		Target string `db:"target" json:"target"`
		Id     string `db:"id" json:"id"`
		Day    string `db:"day" json:"day"`
	}{}
	if err := base().Select("l.target", "c.id", "l.day").OrderBy("l.day DESC", "l.rowid DESC").
		Offset(int64((page - 1) * likesPerPage)).Limit(likesPerPage).All(&items); err != nil {
		return e.InternalServerError("", err)
	}
	return e.JSON(http.StatusOK, map[string]any{"items": items, "page": page,
		"totalPages": (total + likesPerPage - 1) / likesPerPage})
}
