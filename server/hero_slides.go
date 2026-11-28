package main

import (
	"github.com/pocketbase/pocketbase/core"
)

// Home hero slides (PRD-14). API rules let only admins write; these hooks fill the defaults and the author.

// heroDefaults runs on every save (API or dashboard): an empty preset is "fade", an empty duration 5000 ms.
func heroDefaults(e *core.RecordEvent) error {
	if e.Record.GetString("preset") == "" {
		e.Record.Set("preset", "fade")
	}
	if e.Record.GetFloat("duration") == 0 {
		e.Record.Set("duration", 5000)
	}
	return e.Next()
}

func registerHeroSlideHooks(app core.App) {
	app.OnRecordCreate("hero_slides").BindFunc(heroDefaults)
	app.OnRecordUpdate("hero_slides").BindFunc(heroDefaults)

	// A bool has no default in PocketBase: a slide created without `active` in the request body starts active.
	// The author is whoever creates it (superusers, who aren't users, keep what they send).
	app.OnRecordCreateRequest("hero_slides").BindFunc(func(e *core.RecordRequestEvent) error {
		info, err := e.RequestInfo()
		if err != nil {
			return err
		}
		if _, sent := info.Body["active"]; !sent {
			e.Record.Set("active", true)
		}
		if !e.HasSuperuserAuth() && e.Auth != nil {
			e.Record.Set("author", e.Auth.Id)
		}
		return e.Next()
	})
	// The author never changes after creation.
	app.OnRecordUpdateRequest("hero_slides").BindFunc(func(e *core.RecordRequestEvent) error {
		e.Record.Set("author", e.Record.Original().GetString("author"))
		return e.Next()
	})
}
