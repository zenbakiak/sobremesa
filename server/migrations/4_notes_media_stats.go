package migrations

import (
	"encoding/json"

	"github.com/labnl/sobremesa/server/embeds"
	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
	"github.com/pocketbase/pocketbase/tools/types"
)

// Notes become standalone articles with the recipes' editorial workflow, an optional recipe,
// a cover, embeds (YouTube, Instagram, TikTok…) and media items (each file with its own title,
// description and tags). Recipes, notes, gallery photos and media items get impressions, views
// and hearts (stats, stats_daily, likes; written by server/stats.go only).
const (
	visibleNote   = `status = "published" || author = @request.auth.id || @request.auth.role = "editor" || @request.auth.role = "admin"`
	visibleMedia  = `note.status = "published" || note.author = @request.auth.id || @request.auth.role = "editor" || @request.auth.role = "admin"`
	noteMaxUpload = 200 << 20
)

func init() {
	m.Register(func(app core.App) error {
		notes, err := app.FindCollectionByNameOrId("notes")
		if err != nil {
			return err
		}
		recipe := notes.Fields.GetByName("recipe").(*core.RelationField)
		recipe.Required, recipe.CascadeDelete = false, false // a note outlives its recipe
		kind := notes.Fields.GetByName("kind").(*core.SelectField)
		kind.Required, kind.Values = false, []string{"story", "poem", "memory"}
		notes.Fields.Add(
			&core.TextField{Name: "slug", Max: 220, Pattern: "^[a-z0-9-]*$"},
			&core.TextField{Name: "summary", Max: 600},
			&core.FileField{Name: "cover", MaxSelect: 1, MaxSize: 10 << 20,
				MimeTypes: []string{"image/jpeg", "image/png", "image/webp"}, Thumbs: []string{"600x400", "1200x800", ShareThumb}},
			&core.JSONField{Name: "embeds", MaxSize: 20000},
			&core.RelationField{Name: "terms", CollectionId: "sm_terms", MaxSelect: 100},
			&core.JSONField{Name: "tags", MaxSize: 5000},
			&core.SelectField{Name: "status", Required: true, Values: []string{"draft", "in_review", "published", "archived"}, MaxSelect: 1},
			&core.TextField{Name: "review_note", Max: 2000},
			&core.DateField{Name: "published_at"},
		)
		notes.ListRule, notes.ViewRule = types.Pointer(visibleNote), types.Pointer(visibleNote)
		// Attach to your own recipe or to a published one.
		notes.CreateRule = types.Pointer(`@request.auth.id != "" && @request.auth.role != "reader" && @request.body.author = @request.auth.id &&
			(@request.body.recipe:isset = false || @request.body.recipe = "" || @request.body.recipe.author = @request.auth.id || @request.body.recipe.status = "published")`)
		notes.UpdateRule = types.Pointer(`(author = @request.auth.id || @request.auth.role = "editor" || @request.auth.role = "admin") &&
			(@request.body.author:isset = false || @request.body.author = author) &&
			(@request.body.recipe:isset = false || @request.body.recipe = "" || @request.body.recipe = recipe || @request.body.recipe.author = author || @request.body.recipe.status = "published")`)
		notes.DeleteRule = types.Pointer(`author = @request.auth.id || @request.auth.role = "admin"`)
		notes.AddIndex("idx_notes_slug", true, "slug", "slug != ''")
		notes.AddIndex("idx_notes_status", false, "status, published_at", "")
		if _, err := app.DB().NewQuery(`UPDATE notes SET kind = 'memory' WHERE kind IN ('photo', 'audio', 'video')`).Execute(); err != nil {
			return err
		}
		if err := app.Save(notes); err != nil {
			return err
		}

		media := core.NewBaseCollection("media", "sm_media")
		media.Fields.Add(
			&core.RelationField{Name: "note", CollectionId: "sm_notes", Required: true, MaxSelect: 1, CascadeDelete: true},
			&core.FileField{Name: "file", Required: true, MaxSelect: 1, MaxSize: noteMaxUpload, MimeTypes: []string{
				"image/jpeg", "image/png", "image/webp", "image/gif",
				"audio/mpeg", "audio/mp4", "audio/x-m4a", "audio/ogg", "audio/webm", "audio/wav", "audio/x-wav",
				"video/mp4", "video/webm", "video/quicktime", "application/pdf",
			}, Thumbs: []string{"600x400", "1200x800"}},
			&core.TextField{Name: "title", Max: 200},
			&core.TextField{Name: "description", Max: 2000},
			&core.JSONField{Name: "tags", MaxSize: 5000},
			&core.NumberField{Name: "sort", OnlyInt: true},
			&core.AutodateField{Name: "created", OnCreate: true},
			&core.AutodateField{Name: "updated", OnCreate: true, OnUpdate: true},
		)
		media.ListRule, media.ViewRule = types.Pointer(visibleMedia), types.Pointer(visibleMedia)
		media.CreateRule = types.Pointer(`@request.auth.id != "" && @request.body.note.author = @request.auth.id`)
		media.UpdateRule = types.Pointer(`(note.author = @request.auth.id || @request.auth.role = "editor" || @request.auth.role = "admin") &&
			(@request.body.note:isset = false || @request.body.note = note)`)
		media.DeleteRule = types.Pointer(`note.author = @request.auth.id || @request.auth.role = "admin"`)
		media.AddIndex("idx_media_note", false, "note, sort", "")
		if err := app.Save(media); err != nil {
			return err
		}

		// Counters. No API rules (nil = superuser only); /api/sobremesa/stats serves them.
		// target: "recipes/<id>", "recipes/<id>/<gallery file>", "notes/<id>" or "media/<id>".
		counters := func() []core.Field {
			return []core.Field{
				&core.NumberField{Name: "impressions", OnlyInt: true},
				&core.NumberField{Name: "views", OnlyInt: true},
				&core.NumberField{Name: "likes", OnlyInt: true},
			}
		}
		stats := core.NewBaseCollection("stats", "sm_stats")
		stats.Fields.Add(&core.TextField{Name: "target", Required: true, Max: 300})
		stats.Fields.Add(counters()...)
		stats.AddIndex("idx_stats_target", true, "target", "")
		daily := core.NewBaseCollection("stats_daily", "sm_stats_daily")
		daily.Fields.Add(&core.TextField{Name: "target", Required: true, Max: 300}, &core.TextField{Name: "day", Required: true, Max: 10})
		daily.Fields.Add(counters()...)
		daily.AddIndex("idx_stats_daily", true, "target, day", "")
		// liker: "u:<user id>" or "v:<sha256 of the anonymous visitor id>".
		likes := core.NewBaseCollection("likes", "sm_likes")
		likes.Fields.Add(&core.TextField{Name: "target", Required: true, Max: 300}, &core.TextField{Name: "liker", Required: true, Max: 100},
			&core.TextField{Name: "day", Max: 10})
		likes.AddIndex("idx_likes", true, "target, liker", "")
		for _, c := range []*core.Collection{stats, daily, likes} {
			if err := app.Save(c); err != nil {
				return err
			}
		}
		// Who already counted today (sha256 of day, event, target and visitor); pruned daily.
		if _, err := app.DB().NewQuery(`CREATE TABLE stats_seen (key TEXT PRIMARY KEY, day TEXT NOT NULL)`).Execute(); err != nil {
			return err
		}

		if err := moveNoteMedia(app, media); err != nil {
			return err
		}
		notes.Fields.RemoveByName("media")
		notes.Fields.RemoveByName("video_url")
		return app.Save(notes)
	}, func(app core.App) error {
		app.DB().NewQuery("DROP TABLE IF EXISTS stats_seen").Execute()
		for _, name := range []string{"likes", "stats_daily", "stats", "media"} {
			if c, err := app.FindCollectionByNameOrId(name); err == nil {
				if err := app.Delete(c); err != nil {
					return err
				}
			}
		}
		notes, err := app.FindCollectionByNameOrId("notes")
		if err != nil {
			return err
		}
		for _, f := range []string{"slug", "summary", "cover", "embeds", "terms", "tags", "status", "review_note", "published_at"} {
			notes.Fields.RemoveByName(f)
		}
		notes.RemoveIndex("idx_notes_slug")
		notes.RemoveIndex("idx_notes_status")
		notes.Fields.Add(
			&core.FileField{Name: "media", MaxSelect: 10, MaxSize: 50 << 20, Thumbs: []string{"600x400"}},
			&core.URLField{Name: "video_url"},
		)
		return app.Save(notes)
	})
}

// moveNoteMedia: existing notes keep their content. Each media file becomes a media record,
// video_url becomes the first embed, and the note is published if its recipe is.
// Slugs are the record id (no hooks run during migrations); the server slugifies on the next save.
func moveNoteMedia(app core.App, media *core.Collection) error {
	notes, err := app.FindAllRecords("notes")
	if err != nil {
		return err
	}
	fs, err := app.NewFilesystem()
	if err != nil {
		return err
	}
	defer fs.Close()
	for _, n := range notes {
		for i, name := range n.GetStringSlice("media") {
			f, err := fs.GetReuploadableFile(n.BaseFilesPath()+"/"+name, true)
			if err != nil {
				app.Logger().Warn("note media missing, skipped", "note", n.Id, "file", name, "error", err)
				continue
			}
			item := core.NewRecord(media)
			item.Load(map[string]any{"note": n.Id, "file": f, "sort": i})
			if err := app.Save(item); err != nil {
				return err
			}
		}
		list := []embeds.Embed{}
		if e, ok := embeds.Parse(n.GetString("video_url")); ok {
			list = append(list, e)
		}
		embedJSON, _ := json.Marshal(list)
		status := "draft"
		if r, err := app.FindRecordById("recipes", n.GetString("recipe")); err == nil && r.GetString("status") == "published" {
			status = "published"
		}
		_, err := app.DB().NewQuery(`UPDATE notes SET status = {:status}, slug = id, embeds = {:embeds},
			published_at = CASE WHEN {:status} = 'published' THEN created ELSE '' END WHERE id = {:id}`).
			Bind(dbx.Params{"status": status, "embeds": string(embedJSON), "id": n.Id}).Execute()
		if err != nil {
			return err
		}
	}
	return nil
}
