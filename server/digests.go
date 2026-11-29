package main

import (
	"time"

	"github.com/labnl/sobremesa/server/mail"
	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/types"
)

// Notification mails (PRD-20): the daily hearts digest and the weekly follow-up. Only to accounts with
// email_notifications on, a verified email and not cancelled. Sent one by one with a short pause; a failure is
// logged and the batch goes on.

// mailPause: the breath between two mails of a batch (tests set it to 0).
var mailPause = time.Second

// maxLikesListed: hearts listed in the digest; the rest are "y N más".
const maxLikesListed = 10

// notifiable: who gets notification mails.
var notifiable = dbx.HashExp{"email_notifications": true, "verified": true, "deleted": false}

func registerDigests(app core.App) {
	// The cron runs in UTC and Monterrey is UTC-6 all year (statsZone): 9:00 there is 15:00 UTC, and
	// Monday 10:00 is Monday 16:00 UTC.
	app.Cron().MustAdd("mail_likes_digest", "0 15 * * *", func() {
		// up to a second ago: a heart saved in the same millisecond as the query would otherwise never be told
		sendLikesDigests(app, types.NowDateTime().Add(-time.Second))
	})
	app.Cron().MustAdd("mail_follow_up", "0 16 * * 1", func() { sendFollowUps(app) })
}

// digestLikesSQL: hearts on published recipes (the recipe itself, not its gallery photos) given after the author's
// likes_notified_at and up to {:until}, never the author's own, newest first, for authors who get notifications.
// liker_name is the name of a signed-in liker; anonymous hearts (v:…) have none.
const digestLikesSQL = `SELECT r.author AS author, r.id AS recipe, r.title AS title, r.slug AS slug,
	COALESCE(lu.name, '') AS liker_name
FROM likes l
JOIN recipes r ON l.target = 'recipes/' || r.id AND r.status = 'published'
JOIN users u ON u.id = r.author AND u.email_notifications = TRUE AND u.verified = TRUE AND u.deleted = FALSE
LEFT JOIN users lu ON l.liker = 'u:' || lu.id
WHERE l.created != '' AND l.created > u.likes_notified_at AND l.created <= {:until} AND l.liker != 'u:' || r.author
ORDER BY r.author, l.created DESC, l.rowid DESC`

type digestRow struct {
	Author    string `db:"author"`
	Recipe    string `db:"recipe"`
	Title     string `db:"title"`
	Slug      string `db:"slug"`
	LikerName string `db:"liker_name"`
}

// sendLikesDigests mails each author the hearts received since the last digest; no new hearts, no mail.
// likes_notified_at moves (to until) only when the mail went out, so a failed one is retried the next day.
func sendLikesDigests(app core.App, until types.DateTime) {
	rows := []digestRow{}
	if err := app.DB().NewQuery(digestLikesSQL).Bind(dbx.Params{"until": until.String()}).All(&rows); err != nil {
		app.Logger().Error("likes digest: query failed", "error", err)
		return
	}
	byAuthor := map[string][]digestRow{}
	order := []string{}
	for _, r := range rows {
		if byAuthor[r.Author] == nil {
			order = append(order, r.Author)
		}
		byAuthor[r.Author] = append(byAuthor[r.Author], r)
	}
	for i, id := range order {
		if i > 0 {
			time.Sleep(mailPause)
		}
		u, err := app.FindRecordById("users", id)
		if err != nil {
			app.Logger().Error("likes digest: author not found", "user", id, "error", err)
			continue
		}
		d := likesData(u, byAuthor[id])
		if err := sendNotification(app, u, "likes", d); err != nil {
			app.Logger().Error("likes digest not sent", "user", id, "error", err)
			continue
		}
		u.Set("likes_notified_at", until)
		if err := app.Save(u); err != nil {
			app.Logger().Error("likes digest: likes_notified_at not saved", "user", id, "error", err)
		}
	}
}

// likesData: the newest maxLikesListed hearts and how many more; the button goes to the recipe, or to the
// person's recipes when the hearts are on several.
func likesData(u *core.Record, rows []digestRow) mail.Data {
	d := userData(u)
	recipes := map[string]string{}
	for i, r := range rows {
		recipes[r.Recipe] = r.Slug
		if i >= maxLikesListed {
			continue
		}
		who := r.LikerName
		if who == "" {
			who = deletedName // a heart without an account (or from an account without a name)
		}
		d.Likes = append(d.Likes, mail.Like{Who: who, Recipe: r.Title, URL: appURL() + "/recetas/" + r.Slug})
	}
	d.MoreLikes = max(0, len(rows)-maxLikesListed)
	d.ManyRecipes = len(recipes) > 1
	d.Action = appURL() + "/recetas/" + rows[0].Slug
	if d.ManyRecipes {
		d.Action = appURL() + "/perfil/" + u.Id + "/mis-recetas"
	}
	return d
}

// followUpRecipes: the 3 newest published recipes with a cover that are not the person's ("" = anyone's).
// The photo is the cover's 600x400 thumb: PocketBase encodes it as JPEG for a JPEG cover and as PNG for anything else
// (WebP included; served as image/png even though the URL keeps the .webp name), so no WebP reaches the mail.
func followUpRecipes(app core.App, userId string) []mail.Recipe {
	filter, params := `status = "published" && cover != ""`, dbx.Params{}
	if userId != "" {
		filter, params["u"] = filter+` && author != {:u}`, userId
	}
	list, err := app.FindRecordsByFilter("recipes", filter, "-published_at", 3, 0, params)
	if err != nil {
		app.Logger().Error("follow-up: recipes query failed", "error", err)
		return nil
	}
	out := make([]mail.Recipe, len(list))
	for i, r := range list {
		out[i] = mail.Recipe{Title: r.GetString("title"), URL: appURL() + "/recetas/" + r.GetString("slug"),
			Image: apiURL() + "/api/files/" + r.Collection().Id + "/" + r.Id + "/" + r.GetString("cover") + "?thumb=600x400"}
	}
	return out
}

// sendFollowUps mails the weekly "¿Qué vamos a cocinar esta semana?" with 3 recipes to everyone notifiable.
func sendFollowUps(app core.App) {
	users, err := app.FindAllRecords("users", notifiable)
	if err != nil {
		app.Logger().Error("follow-up: users query failed", "error", err)
		return
	}
	for i, u := range users {
		if i > 0 {
			time.Sleep(mailPause)
		}
		d := userData(u)
		if d.Recipes = followUpRecipes(app, u.Id); len(d.Recipes) == 0 {
			continue
		}
		if err := sendNotification(app, u, "follow_up", d); err != nil {
			app.Logger().Error("follow-up not sent", "user", u.Id, "error", err)
		}
	}
}
