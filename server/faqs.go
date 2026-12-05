package main

import (
	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// Frequently asked questions (PRD-16). API rules let only admins write; these hooks fill the author, the default
// of `active` and the category slug, and refuse to delete a category that still has questions. The legal pages
// (issue #91) share the author hooks.

// faqSlug runs on every save (API or dashboard): an empty slug comes from the name, made unique with -2, -3…
// A slug that is sent is kept as is (the unique index rejects a repeated one).
func faqSlug(e *core.RecordEvent) error {
	if e.Record.GetString("slug") == "" {
		e.Record.Set("slug", uniqueSlug(e.App, "faq_categories", slugify(e.Record.GetString("name")), "categoria", e.Record.Id))
	}
	return e.Next()
}

// setFaqAuthor: the author is whoever creates the record (superusers, who aren't users, keep what they send).
func setFaqAuthor(e *core.RecordRequestEvent) error {
	if !e.HasSuperuserAuth() && e.Auth != nil {
		e.Record.Set("author", e.Auth.Id)
	}
	return e.Next()
}

// keepFaqAuthor: the author never changes after creation.
func keepFaqAuthor(e *core.RecordRequestEvent) error {
	e.Record.Set("author", e.Record.Original().GetString("author"))
	return e.Next()
}

func registerFaqHooks(app core.App) {
	app.OnRecordCreate("faq_categories").BindFunc(faqSlug)
	app.OnRecordUpdate("faq_categories").BindFunc(faqSlug)
	app.OnRecordCreateRequest("faq_categories", "legal_pages").BindFunc(setFaqAuthor)
	app.OnRecordUpdateRequest("faq_categories", "faqs", "legal_pages").BindFunc(keepFaqAuthor)

	// A bool has no default in PocketBase: a question created without `active` in the request body starts active.
	app.OnRecordCreateRequest("faqs").BindFunc(func(e *core.RecordRequestEvent) error {
		info, err := e.RequestInfo()
		if err != nil {
			return err
		}
		if _, sent := info.Body["active"]; !sent {
			e.Record.Set("active", true)
		}
		return setFaqAuthor(e)
	})

	// PocketBase already refuses (the relation is required, without cascade), but with a generic English message.
	app.OnRecordDeleteRequest("faq_categories").BindFunc(func(e *core.RecordRequestEvent) error {
		n, err := e.App.CountRecords("faqs", dbx.HashExp{"category": e.Record.Id})
		if err != nil {
			return err
		}
		if n > 0 {
			return apis.NewBadRequestError("La categoría tiene preguntas; muévelas a otra categoría o bórralas antes de borrarla.", nil)
		}
		return e.Next()
	})
}
