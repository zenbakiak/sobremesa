package main

import (
	"net/http"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// Public profiles (PRD-17): what anyone may read about a person, and the person's favourite recipes.

// keepFavorites marks (in memory, never stored) a user created through the API that sent show_favorites itself.
const keepFavorites = "@sobremesaKeepFavorites"

func registerProfileHooks(app core.App) {
	// role, locale and email_notifications are hidden fields (migrations/9i_profile_favorites.go, 9j_mail.go): shown
	// only to the person and admins;
	// name, avatar and bio stay public (list/view rule ""). Also covers login, expand=author and realtime, which
	// enrich the user records the same way. Superusers see every field anyway.
	app.OnRecordEnrich("users").BindFunc(func(e *core.RecordEnrichEvent) error {
		if a := e.RequestInfo.Auth; a != nil && (a.Id == e.Record.Id || a.GetString("role") == "admin") {
			e.Record.Unhide("role", "locale", "email_notifications")
		}
		return e.Next()
	})

	// show_favorites: on for new accounts unless the request sends it.
	app.OnRecordCreateRequest("users").BindFunc(func(e *core.RecordRequestEvent) error {
		info, err := e.RequestInfo()
		if err != nil {
			return e.InternalServerError("", err)
		}
		if _, sent := info.Body["show_favorites"]; sent {
			e.Record.SetRaw(keepFavorites, true)
		}
		return e.Next()
	})
	app.OnRecordCreate("users").BindFunc(func(e *core.RecordEvent) error {
		if keep, _ := e.Record.GetRaw(keepFavorites).(bool); !keep {
			e.Record.Set("show_favorites", true)
		}
		// Notification mails start on (PRD-20); only cancelling an account sets deleted (account.go).
		e.Record.Set("email_notifications", true)
		e.Record.Set("deleted", false)
		return e.Next()
	})
	// The update rule also lets admins edit a user; this choice is the person's alone.
	app.OnRecordUpdateRequest("users").BindFunc(func(e *core.RecordRequestEvent) error {
		changed := e.Record.GetBool("show_favorites") != e.Record.Original().GetBool("show_favorites")
		if changed && !e.HasSuperuserAuth() && (e.Auth == nil || e.Auth.Id != e.Record.Id) {
			return apis.NewForbiddenError("Solo la propia persona decide si muestra sus favoritos.", nil)
		}
		orig := e.Record.Original()
		if e.Record.GetBool("email_notifications") != orig.GetBool("email_notifications") && !e.HasSuperuserAuth() &&
			(e.Auth == nil || e.Auth.Id != e.Record.Id) {
			return apis.NewForbiddenError("Solo la propia persona decide si recibe correos de notificaciones.", nil)
		}
		if e.Record.GetBool("deleted") != orig.GetBool("deleted") && !e.HasSuperuserAuth() {
			return apis.NewForbiddenError("Una cuenta se cancela desde el enlace del correo.", nil)
		}
		return e.Next()
	})
}

// profileLikesSQL adds up the hearts on everything of the person that is public: published recipes and their
// gallery photos, published notes of published recipes and their media, and the media of published recipes.
const profileLikesSQL = `WITH mine(target) AS (
	SELECT 'recipes/' || r.id FROM recipes r WHERE r.author = {:u} AND r.status = 'published'
	UNION ALL SELECT 'recipes/' || r.id || '/' || g.value
		FROM recipes r, json_each(CASE WHEN json_valid(r.gallery) THEN r.gallery ELSE '[]' END) g
		WHERE r.author = {:u} AND r.status = 'published'
	UNION ALL SELECT 'notes/' || n.id FROM notes n JOIN recipes r ON r.id = n.recipe
		WHERE n.author = {:u} AND n.status = 'published' AND r.status = 'published'
	UNION ALL SELECT 'media/' || m.id FROM media m JOIN notes n ON n.id = m.note JOIN recipes r ON r.id = n.recipe
		WHERE n.author = {:u} AND n.status = 'published' AND r.status = 'published'
	UNION ALL SELECT 'media/' || m.id FROM media m JOIN recipes r ON r.id = m.recipe
		WHERE r.author = {:u} AND r.status = 'published'
)
SELECT COALESCE(SUM(s.likes), 0) FROM stats s JOIN mine ON mine.target = s.target`

// GET /api/sobremesa/profiles/{id} → {id, name, avatar, bio, recipes, likes, show_favorites}; never email, role
// or locale. recipes = published recipes; likes = hearts received (profileLikesSQL). 404 if the user doesn't exist
// or cancelled the account.
func profileHandler(e *core.RequestEvent) error {
	u, err := e.App.FindRecordById("users", e.Request.PathValue("id"))
	if err != nil || u.GetBool("deleted") { // a cancelled account has no profile (account.go)
		return e.NotFoundError("", err)
	}
	var recipes, likes int
	if err := e.App.DB().Select("COUNT(*)").From("recipes").
		Where(dbx.HashExp{"author": u.Id, "status": "published"}).Row(&recipes); err != nil {
		return e.InternalServerError("", err)
	}
	if err := e.App.DB().NewQuery(profileLikesSQL).Bind(dbx.Params{"u": u.Id}).Row(&likes); err != nil {
		return e.InternalServerError("", err)
	}
	return e.JSON(http.StatusOK, map[string]any{"id": u.Id, "name": u.GetString("name"), "avatar": u.GetString("avatar"),
		"bio": u.GetString("bio"), "recipes": recipes, "likes": likes, "show_favorites": u.GetBool("show_favorites")})
}

const favoritesPerPage = 24

// GET /api/sobremesa/profiles/{id}/favorites?page=N → {items: [recipe], page, totalPages, totalItems}
// Published recipes the person hearted (the recipe itself, not its gallery photos), expanded with author and
// terms like the recipe listings. likes has no timestamp: newest day first, then latest inserted (rowid).
// With show_favorites off, only the person sees them; anyone else gets {private: true} and no items.
func profileFavoritesHandler(e *core.RequestEvent) error {
	u, err := e.App.FindRecordById("users", e.Request.PathValue("id"))
	if err != nil || u.GetBool("deleted") {
		return e.NotFoundError("", err)
	}
	if !u.GetBool("show_favorites") && (e.Auth == nil || e.Auth.Id != u.Id) {
		return e.JSON(http.StatusOK, map[string]any{"private": true, "items": []any{}, "page": 1, "totalPages": 0, "totalItems": 0})
	}
	page := max(1, atoiOr(e.Request.URL.Query().Get("page"), 1))
	base := func() *dbx.SelectQuery {
		return e.App.DB().Select().From("likes l").
			InnerJoin("recipes r", dbx.NewExp(`l.target = 'recipes/' || r.id AND r.status = 'published'`)).
			Where(dbx.HashExp{"l.liker": "u:" + u.Id})
	}
	var total int
	if err := base().Select("COUNT(*)").Row(&total); err != nil {
		return e.InternalServerError("", err)
	}
	ids := []string{}
	if err := base().Select("r.id").OrderBy("l.day DESC", "l.rowid DESC").
		Offset(int64((page - 1) * favoritesPerPage)).Limit(favoritesPerPage).Column(&ids); err != nil {
		return e.InternalServerError("", err)
	}
	found, err := e.App.FindRecordsByIds("recipes", ids)
	if err != nil {
		return e.InternalServerError("", err)
	}
	byId := map[string]*core.Record{}
	for _, r := range found {
		byId[r.Id] = r
	}
	items := make([]*core.Record, 0, len(ids))
	for _, id := range ids {
		if r := byId[id]; r != nil {
			items = append(items, r)
		}
	}
	if err := apis.EnrichRecords(e, items, "terms.taxonomy", "author"); err != nil {
		return e.InternalServerError("", err)
	}
	return e.JSON(http.StatusOK, map[string]any{"items": items, "page": page,
		"totalPages": (total + favoritesPerPage - 1) / favoritesPerPage, "totalItems": total})
}
