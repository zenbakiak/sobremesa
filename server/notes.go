package main

import (
	"strings"
	"time"

	"github.com/labnl/sobremesa/server/embeds"
	validation "github.com/pocketbase/ozzo-validation/v4"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// Notes follow the recipes' editorial workflow (editorial in recipes.go): authors submit, editors and admins publish.
func registerNoteHooks(app core.App) {
	app.OnRecordCreateRequest("notes").BindFunc(func(e *core.RecordRequestEvent) error {
		if e.Record.GetString("status") == "" {
			e.Record.Set("status", "draft")
		}
		if err := editorial(e, noteMissing); err != nil {
			return err
		}
		return e.Next()
	})
	app.OnRecordUpdateRequest("notes").BindFunc(func(e *core.RecordRequestEvent) error {
		if err := editorial(e, noteMissing); err != nil {
			return err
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
		if r.GetString("status") == "published" {
			r.Set("review_note", "")
			if r.GetDateTime("published_at").IsZero() {
				r.Set("published_at", time.Now())
			}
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

	// A note's media items are part of its content: like the note itself, only drafts change
	// for their author. Runs after the API rules, so whoever gets here may touch the note.
	draftOnly := func(e *core.RecordRequestEvent) error {
		if role := actorRole(e); role == "editor" || role == "admin" {
			return e.Next()
		}
		note, err := e.App.FindRecordById("notes", e.Record.GetString("note"))
		if err != nil {
			return e.NotFoundError("", err)
		}
		if note.GetString("status") != "draft" {
			return apis.NewForbiddenError(draftOnlyMsg, nil)
		}
		return e.Next()
	}
	app.OnRecordCreateRequest("media").BindFunc(draftOnly)
	app.OnRecordUpdateRequest("media").BindFunc(draftOnly)
	app.OnRecordDeleteRequest("media").BindFunc(draftOnly)
}

// noteMissing: what a note needs before review (PRD-07).
func noteMissing(_ core.App, r *core.Record) (validation.Errors, error) {
	errs := validation.Errors{}
	for _, f := range []string{"title", "kind", "body"} {
		if strings.TrimSpace(r.GetString(f)) == "" {
			errs[f] = errRequired
		}
	}
	return errs, nil
}
