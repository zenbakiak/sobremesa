package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"regexp"
	"slices"
	"strings"
	"time"

	"github.com/labnl/sobremesa/server/cache"
	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/types"
)

// Impressions (a card was listed), views (a page or file was opened) and hearts, for recipes,
// notes, recipe gallery photos and media items. A target is "recipes/<id>", "recipes/<id>/<gallery file>",
// "notes/<id>" or "media/<id>". Only published content counts; each visitor counts once per day
// per event and target. Totals are public; the daily breakdown is for the owner, editors and admins.

var (
	botUA     = regexp.MustCompile(`(?i)bot|crawl|spider|slurp|preview|headless|facebookexternalhit|whatsapp|telegram`)
	visitorID = regexp.MustCompile(`^[\w-]{16,64}$`)
	// ponytail: Monterrey has no DST since 2022; switch to time.LoadLocation if days must follow another zone.
	statsZone = time.FixedZone("America/Monterrey", -6*3600)
)

func statsDay(t time.Time) string { return t.In(statsZone).Format(time.DateOnly) }

func sha(s string) string {
	h := sha256.Sum256([]byte(s))
	return hex.EncodeToString(h[:])
}

// visitor identifies who is counting or liking: the signed-in user, or the anonymous visitor id the
// browser keeps in localStorage (X-Visitor header, stored hashed). "" if neither.
// ponytail: anonymous ids are self-declared, so hearts from scripts are possible; add rate limits
// (dashboard > Settings > Rate limits on /api/sobremesa/) if that shows up.
func visitor(e *core.RequestEvent) string {
	if e.Auth != nil {
		return "u:" + e.Auth.Id
	}
	if v := e.Request.Header.Get("X-Visitor"); visitorID.MatchString(v) {
		return "v:" + sha(v)
	}
	return ""
}

// resolveTarget finds what a target points to: the owner (author) and whether it is published.
func resolveTarget(app core.App, target string) (owner string, public, ok bool) {
	parts := strings.Split(target, "/")
	if len(parts) < 2 || len(parts) > 3 || parts[1] == "" {
		return "", false, false
	}
	kind, id := parts[0], parts[1]
	if kind == "media" && len(parts) == 2 {
		m, err := app.FindRecordById("media", id)
		if err != nil {
			return "", false, false
		}
		// a media item counts as content of its note, or of its recipe (story photos, PRD-18)
		if kind, id = "notes", m.GetString("note"); id == "" {
			kind, id = "recipes", m.GetString("recipe")
		}
	}
	switch kind {
	case "recipes":
		r, err := app.FindRecordById("recipes", id)
		if err != nil || (len(parts) == 3 && !slices.Contains(r.GetStringSlice("gallery"), parts[2])) {
			return "", false, false
		}
		return r.GetString("author"), r.GetString("status") == "published", true
	case "notes", "media":
		if len(parts) != 2 {
			return "", false, false
		}
		n, err := app.FindRecordById("notes", id)
		if err != nil {
			return "", false, false
		}
		return n.GetString("author"), n.GetString("status") == "published", true
	}
	return "", false, false
}

// bump adds n to one counter (impressions, views or likes) in the totals and in the day's row.
func bump(app core.App, target, day, counter string, n int) error {
	if !slices.Contains([]string{"impressions", "views", "likes"}, counter) {
		panic("bump: unknown counter " + counter)
	}
	p := dbx.Params{"t": target, "d": day, "n": n}
	if _, err := app.DB().NewQuery(`INSERT INTO stats (target, ` + counter + `) VALUES ({:t}, {:n})
		ON CONFLICT(target) DO UPDATE SET ` + counter + ` = ` + counter + ` + {:n}`).Bind(p).Execute(); err != nil {
		return err
	}
	_, err := app.DB().NewQuery(`INSERT INTO stats_daily (target, day, ` + counter + `) VALUES ({:t}, {:d}, {:n})
		ON CONFLICT(target, day) DO UPDATE SET ` + counter + ` = ` + counter + ` + {:n}`).Bind(p).Execute()
	return err
}

type statsRow struct {
	Target      string `db:"target" json:"-"`
	Day         string `db:"day" json:"day,omitempty"`
	Impressions int    `db:"impressions" json:"impressions"`
	Views       int    `db:"views" json:"views"`
	Likes       int    `db:"likes" json:"likes"`
	Liked       bool   `db:"-" json:"liked"`
}

// POST /api/sobremesa/track {"event": "impression" | "view", "targets": [...]} → 204
func trackHandler(e *core.RequestEvent) error {
	var body struct {
		Event   string   `json:"event"`
		Targets []string `json:"targets"`
	}
	counter := map[string]string{"impression": "impressions", "view": "views"}
	if err := e.BindBody(&body); err != nil || counter[body.Event] == "" || len(body.Targets) == 0 || len(body.Targets) > 100 {
		return e.BadRequestError("Se espera event (impression | view) y de 1 a 100 targets.", nil)
	}
	if botUA.MatchString(e.Request.UserAgent()) {
		return e.NoContent(http.StatusNoContent)
	}
	who := visitor(e)
	if who == "" {
		who = "ip:" + e.RealIP() + e.Request.UserAgent()
	}
	day := statsDay(time.Now())
	slices.Sort(body.Targets)
	err := e.App.RunInTransaction(func(tx core.App) error {
		for _, t := range slices.Compact(body.Targets) {
			if _, public, ok := resolveTarget(tx, t); !ok || !public {
				continue
			}
			res, err := tx.DB().NewQuery(`INSERT OR IGNORE INTO stats_seen (key, day) VALUES ({:k}, {:d})`).
				Bind(dbx.Params{"k": sha(day + "|" + body.Event + "|" + t + "|" + who), "d": day}).Execute()
			if err != nil {
				return err
			}
			if n, _ := res.RowsAffected(); n == 0 {
				continue // already counted today
			}
			if err := bump(tx, t, day, counter[body.Event], 1); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return e.InternalServerError("", err)
	}
	return e.NoContent(http.StatusNoContent)
}

// POST /api/sobremesa/like {"target": "...", "liked": true | false} → {"likes": n, "liked": bool}
// Signed-in or anonymous (X-Visitor). Setting the same state twice is a no-op.
func likeHandler(e *core.RequestEvent) error {
	var body struct {
		Target string `json:"target"`
		Liked  bool   `json:"liked"`
	}
	if err := e.BindBody(&body); err != nil || body.Target == "" {
		return e.BadRequestError("Se espera target y liked.", nil)
	}
	who := visitor(e)
	if who == "" || botUA.MatchString(e.Request.UserAgent()) {
		return e.BadRequestError("Falta la sesión o el encabezado X-Visitor.", nil)
	}
	if _, public, ok := resolveTarget(e.App, body.Target); !ok || !public {
		return e.NotFoundError("", nil)
	}
	day := statsDay(time.Now())
	changed := false
	err := e.App.RunInTransaction(func(tx core.App) error {
		q := `INSERT OR IGNORE INTO likes (target, liker, day, created) VALUES ({:t}, {:w}, {:d}, {:c})` // created: the hearts digest (digests.go)
		delta := 1
		if !body.Liked {
			q, delta = `DELETE FROM likes WHERE target = {:t} AND liker = {:w}`, -1
		}
		res, err := tx.DB().NewQuery(q).Bind(dbx.Params{"t": body.Target, "w": who, "d": day, "c": types.NowDateTime().String()}).Execute()
		if err != nil {
			return err
		}
		if n, _ := res.RowsAffected(); n == 0 {
			return nil
		}
		changed = true
		return bump(tx, body.Target, day, "likes", delta) // daily likes are net: hearts given minus taken back
	})
	if err != nil {
		return e.InternalServerError("", err)
	}
	if changed && kv != nil {
		likeCache(e, who)
	}
	row := statsRow{}
	e.App.DB().NewQuery(`SELECT likes FROM stats WHERE target = {:t}`).Bind(dbx.Params{"t": body.Target}).One(&row)
	return e.JSON(http.StatusOK, map[string]any{"likes": row.Likes, "liked": body.Liked})
}

// GET /api/sobremesa/stats?targets=a,b → {"a": {"impressions", "views", "likes", "liked"}, …}
// Public totals; `liked` is the caller's heart (session or X-Visitor). Unknown targets come back as zeros.
func statsHandler(e *core.RequestEvent) error {
	targets := splitList(e.Request.URL.Query().Get("targets"))
	if len(targets) == 0 || len(targets) > 200 {
		return e.BadRequestError("Se esperan de 1 a 200 targets.", nil)
	}
	in := make([]any, len(targets))
	out := map[string]*statsRow{}
	for i, t := range targets {
		in[i], out[t] = t, &statsRow{}
	}
	// Totals come from sm:stats:<target> (30 s) when the cache is on; only the missing ones go to SQLite.
	missing := in
	if kv != nil {
		keys := make([]string, len(targets))
		for i, t := range targets {
			keys[i] = "sm:stats:" + t
		}
		state := cache.Bypass
		if vals, ok := kv.MGet(keys); ok {
			missing, state = []any{}, cache.Hit
			for i, v := range vals {
				if v == nil || json.Unmarshal(v, out[targets[i]]) != nil {
					missing, state = append(missing, targets[i]), cache.Miss
				}
			}
		}
		e.Response.Header().Set("X-Cache", string(state))
	}
	if len(missing) > 0 {
		rows := []statsRow{}
		if err := e.App.DB().Select("target", "impressions", "views", "likes").From("stats").
			Where(dbx.In("target", missing...)).All(&rows); err != nil {
			return e.InternalServerError("", err)
		}
		for _, r := range rows {
			*out[r.Target] = r
		}
		fresh := map[string][]byte{}
		for _, t := range missing {
			fresh["sm:stats:"+t.(string)], _ = json.Marshal(out[t.(string)])
		}
		kv.SetMany(fresh, statsTTL)
	}
	if who := visitor(e); who != "" {
		var liked []string
		e.App.DB().Select("target").From("likes").Where(dbx.HashExp{"liker": who}).AndWhere(dbx.In("target", in...)).Column(&liked)
		for _, t := range liked {
			out[t].Liked = true
		}
	}
	return e.JSON(http.StatusOK, out)
}

// GET /api/sobremesa/stats/daily?targets=a,b&days=30 → {"a": {"total": {…}, "days": [{"day", …}]}}
// Only the target's author, editors and admins; one forbidden target fails the whole request.
func dailyStatsHandler(e *core.RequestEvent) error {
	if e.Auth == nil {
		return e.UnauthorizedError("", nil)
	}
	qp := e.Request.URL.Query()
	targets := splitList(qp.Get("targets"))
	if len(targets) == 0 || len(targets) > 100 {
		return e.BadRequestError("Se esperan de 1 a 100 targets.", nil)
	}
	days := min(366, max(1, atoiOr(qp.Get("days"), 30)))
	role := e.Auth.GetString("role")
	staff := e.HasSuperuserAuth() || role == "editor" || role == "admin"
	from := statsDay(time.Now().AddDate(0, 0, -days+1))
	out := map[string]any{}
	for _, t := range targets {
		owner, _, ok := resolveTarget(e.App, t)
		if !ok || (!staff && owner != e.Auth.Id) {
			return e.NotFoundError("", nil) // 404, like the API rules: no hint that it exists
		}
		total := statsRow{}
		e.App.DB().Select("impressions", "views", "likes").From("stats").Where(dbx.HashExp{"target": t}).One(&total)
		rows := []statsRow{}
		if err := e.App.DB().Select("day", "impressions", "views", "likes").From("stats_daily").
			Where(dbx.HashExp{"target": t}).AndWhere(dbx.NewExp("day >= {:from}", dbx.Params{"from": from})).
			OrderBy("day").All(&rows); err != nil {
			return e.InternalServerError("", err)
		}
		out[t] = map[string]any{"total": total, "days": rows}
	}
	return e.JSON(http.StatusOK, out)
}

func registerStats(app core.App) {
	// Deleted content takes its counters (and its gallery photos' / media items') along.
	forget := func(prefix string) func(e *core.RecordEvent) error {
		return func(e *core.RecordEvent) error {
			t := prefix + e.Record.Id
			for _, table := range []string{"stats", "stats_daily", "likes"} {
				e.App.DB().NewQuery(`DELETE FROM ` + table + ` WHERE target = {:t} OR target LIKE {:like}`).
					Bind(dbx.Params{"t": t, "like": t + "/%"}).Execute()
			}
			return e.Next()
		}
	}
	app.OnRecordAfterDeleteSuccess("recipes").BindFunc(forget("recipes/"))
	app.OnRecordAfterDeleteSuccess("notes").BindFunc(forget("notes/"))
	app.OnRecordAfterDeleteSuccess("media").BindFunc(forget("media/"))

	app.Cron().MustAdd("stats_seen_prune", "15 0 * * *", func() {
		app.DB().NewQuery(`DELETE FROM stats_seen WHERE day < {:d}`).Bind(dbx.Params{"d": statsDay(time.Now())}).Execute()
	})
}
