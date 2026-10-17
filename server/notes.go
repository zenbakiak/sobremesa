package main

import (
	"time"

	"github.com/labnl/sobremesa/server/embeds"
	validation "github.com/pocketbase/ozzo-validation/v4"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// Notes follow the recipes' editorial workflow (canTransition): authors submit, editors and admins publish.
func registerNoteHooks(app core.App) {
	app.OnRecordCreateRequest("notes").BindFunc(func(e *core.RecordRequestEvent) error {
		if e.Record.GetString("status") == "" {
			e.Record.Set("status", "draft")
		}
		if !canTransition(actorRole(e), "", e.Record.GetString("status")) {
			return apis.NewForbiddenError("Estado inicial no permitido.", nil)
		}
		return e.Next()
	})
	app.OnRecordUpdateRequest("notes").BindFunc(func(e *core.RecordRequestEvent) error {
		from, to := e.Record.Original().GetString("status"), e.Record.GetString("status")
		if !canTransition(actorRole(e), from, to) {
			return apis.NewForbiddenError("Cambio de estado no permitido: "+from+" → "+to, nil)
		}
		return e.Next()
	})

	// Derived fields on every save (API or dashboard).
	derive := func(e *core.RecordEvent) error {
		r := e.Record
		if s := r.GetString("slug"); s == "" || s == r.Id { // migrated notes carry their id as slug
			r.Set("slug", uniqueSlug(e.App, "notes", slugify(r.GetString("title")), "nota", r.Id))
		}
		if r.GetString("status") == "" {
			r.Set("status", "draft")
		}
		if r.GetString("status") == "published" && r.GetDateTime("published_at").IsZero() {
			r.Set("published_at", time.Now())
		}
		list, err := embeds.Normalize([]byte(r.GetString("embeds")))
		if err != nil {
			return validation.Errors{"embeds": validation.NewError("validation_invalid_embed", err.Error())}
		}
		r.Set("embeds", list)
		return e.Next()
	}
	app.OnRecordCreate("notes").BindFunc(derive)
	app.OnRecordUpdate("notes").BindFunc(derive)
}
