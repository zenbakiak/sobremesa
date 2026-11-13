package main

import (
	"reflect"

	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// Pre-generated voice (PRD-09): speech_pending tells the worker which published recipe or note needs its
// speech_audio (re)generated. The server sets it; only the worker (a superuser) clears it.

// spokenFields: what the voice reads of each collection. Changes to anything else (cover, terms…) don't
// need new audio.
var spokenFields = map[string][]string{
	"recipes": {"title", "instructions", "ingredients_text", "ingredient_lines", "story", "servings", "yield"},
	"notes":   {"title", "body"},
}

// markSpeechPending runs on every save: a record that becomes published, or changes what is read while
// published, needs its audio.
func markSpeechPending(e *core.RecordEvent) error {
	r := e.Record
	if r.GetString("status") == "published" && spokenChanged(r) {
		r.Set("speech_pending", true)
	}
	return e.Next()
}

func spokenChanged(r *core.Record) bool {
	orig := r.Original()
	if orig.GetString("status") != "published" {
		return true
	}
	for _, f := range spokenFields[r.Collection().Name] {
		if !reflect.DeepEqual(r.GetRaw(f), orig.GetRaw(f)) {
			return true
		}
	}
	return false
}

// speechPendingByHand: authors and editors can't set or clear the flag through the API.
func speechPendingByHand(e *core.RecordRequestEvent) error {
	if !e.HasSuperuserAuth() && e.Record.GetBool("speech_pending") != e.Record.Original().GetBool("speech_pending") {
		return apis.NewForbiddenError("Los audios pendientes los marca el servidor.", nil)
	}
	return e.Next()
}

func registerSpeechHooks(app core.App) {
	for _, name := range []string{"recipes", "notes"} {
		app.OnRecordCreateRequest(name).BindFunc(speechPendingByHand)
		app.OnRecordUpdateRequest(name).BindFunc(speechPendingByHand)
		app.OnRecordCreate(name).BindFunc(markSpeechPending)
		app.OnRecordUpdate(name).BindFunc(markSpeechPending)
	}
}
