package main

import (
	"fmt"
	"path/filepath"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gabriel-vasile/mimetype"
	"github.com/labnl/sobremesa/server/embeds"
	"github.com/pocketbase/dbx"
	validation "github.com/pocketbase/ozzo-validation/v4"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/filesystem"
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
		if err := bodyLimit(e.Record); err != nil {
			return err
		}
		return e.Next()
	})
	app.OnRecordUpdateRequest("notes").BindFunc(func(e *core.RecordRequestEvent) error {
		if err := editorial(e, noteMissing); err != nil {
			return err
		}
		if err := bodyLimit(e.Record); err != nil {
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
		if r.GetString("kind") == "video" {
			if err := videoEmbeds(e.App, r, list); err != nil {
				if ve, ok := err.(validation.Error); ok {
					return validation.Errors{"embeds": ve}
				}
				return err
			}
		}
		r.Set("embeds", list)
		return e.Next()
	}
	app.OnRecordCreate("notes").BindFunc(derive)
	app.OnRecordUpdate("notes").BindFunc(derive)

	// A note's media items are part of its content: like the note itself, only drafts change
	// for their author. Runs after the API rules, so whoever gets here may touch the note.
	// A recipe's media items (PRD-18) need no check here: their API rules already keep authors to drafts.
	draftOnly := func(e *core.RecordRequestEvent) error {
		if role := actorRole(e); role == "editor" || role == "admin" || e.Record.GetString("note") == "" {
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
	app.OnRecordCreateRequest("media").BindFunc(oneParent)
	app.OnRecordUpdateRequest("media").BindFunc(oneParent)
	app.OnRecordCreateRequest("media").BindFunc(draftOnly)
	app.OnRecordUpdateRequest("media").BindFunc(draftOnly)
	app.OnRecordDeleteRequest("media").BindFunc(draftOnly)
	app.OnRecordCreateRequest("media").BindFunc(mediaLimits)
	app.OnRecordUpdateRequest("media").BindFunc(mediaLimits)

	// A bookmark points at something that exists and that whoever saves it can see: published, or their own.
	app.OnRecordCreateRequest("bookmarks").BindFunc(func(e *core.RecordRequestEvent) error {
		owner, public, ok := resolveTarget(e.App, e.Record.GetString("target"))
		if !ok || (!public && owner != e.Record.GetString("user")) {
			return apis.NewBadRequestError("Eso no existe o no está publicado; no se puede guardar.",
				validation.Errors{"target": validation.NewError("validation_invalid_target", "No existe o no está publicado.")})
		}
		return e.Next()
	})
}

// noteBodyMax: the text of a note (memory, verses, quote or transcription), in characters.
const noteBodyMax = 10000

// bodyLimit checks the body only when it changes, so an older, longer note can still be edited otherwise.
func bodyLimit(r *core.Record) error {
	body := r.GetString("body")
	if body == r.Original().GetString("body") || utf8.RuneCountInString(body) <= noteBodyMax {
		return nil
	}
	return apis.NewBadRequestError("El texto admite hasta 10 000 caracteres.",
		validation.Errors{"body": validation.NewError("validation_max_text_constraint", "Máximo 10 000 caracteres.")})
}

// videoEmbeds: a video note carries at most one link, from YouTube or Vimeo, and not alongside an uploaded file.
func videoEmbeds(app core.App, r *core.Record, list []embeds.Embed) error {
	if len(list) == 0 {
		return nil
	}
	if len(list) > 1 {
		return validation.NewError("validation_too_many_embeds", "Un video lleva un solo enlace.")
	}
	if p := list[0].Provider; p != "youtube" && p != "vimeo" {
		return validation.NewError("validation_invalid_embed", "El enlace del video debe ser de YouTube o Vimeo.")
	}
	if !r.IsNew() {
		n, err := mediaCount(app, r.Id)
		if err != nil {
			return err
		}
		if n > 0 {
			return validation.NewError("validation_file_and_embed", "Un video lleva un archivo o un enlace, no ambos.")
		}
	}
	return nil
}

func mediaCount(app core.App, noteID string) (int64, error) {
	return app.CountRecords("media", dbx.HashExp{"note": noteID})
}

// mediaRule: what files a note of each kind takes (PRD-11). Kinds missing here (story, older notes) keep the
// field's own limits.
type mediaRule struct {
	mimes   []string
	maxSize int64
	max     int64
	label   string // for the error messages
}

var (
	imageRule  = mediaRule{[]string{"image/jpeg", "image/png", "image/webp"}, maxImageSize, 5, "JPG, PNG o WebP de hasta 2 MB"}
	mediaRules = map[string]mediaRule{
		"memory": {}, "poem": {}, "quote": {},
		"photo_set": imageRule, "illustration_set": imageRule,
		"video": {[]string{"video/mp4"}, 30 << 20, 1, "MP4 de hasta 30 MB"},
		// video/mp4: Safari records audio as an MP4 that sniffs as video.
		"audio": {[]string{"audio/mpeg", "audio/wav", "audio/x-wav", "audio/webm", "audio/ogg", "audio/mp4", "audio/x-m4a", "video/mp4"},
			10 << 20, 1, "MP3, WAV, WebM, OGG o M4A de hasta 10 MB"},
	}
)

// maxImageSize: no stored image weighs more (PRD-13), whatever the note's kind; video, audio and PDF keep the field's 200 MB.
const maxImageSize = 2 << 20

// oneParent: a media item belongs to a note or to a recipe (PRD-18), never to both nor to neither.
func oneParent(e *core.RecordRequestEvent) error {
	if (e.Record.GetString("note") == "") == (e.Record.GetString("recipe") == "") {
		msg := "Un archivo pertenece a un recuerdo o a una receta, no a ambos ni a ninguno."
		err := validation.NewError("validation_media_parent", msg)
		return apis.NewBadRequestError(msg, validation.Errors{"note": err, "recipe": err})
	}
	return e.Next()
}

// recipeMediaMax: extra photos of a recipe's story (PRD-18).
const recipeMediaMax = 3

// recipeMediaLimits: a recipe takes up to 3 images, JPG, PNG or WebP of up to 2 MB, like its cover. The count is also
// checked when a media item moves to another recipe (superusers from the dashboard), and so is its stored file's type.
func recipeMediaLimits(e *core.RecordRequestEvent) error {
	fail := func(msg string) error {
		return apis.NewBadRequestError(msg, validation.Errors{"file": validation.NewError("validation_media_limit", msg)})
	}
	r := e.Record
	recipe := r.GetString("recipe")
	files := r.GetUnsavedFiles("file")
	if recipe != r.Original().GetString("recipe") {
		n, err := e.App.CountRecords("media", dbx.HashExp{"recipe": recipe})
		if err != nil {
			return e.InternalServerError("", err)
		}
		if n >= recipeMediaMax {
			return fail(fmt.Sprintf("Una receta admite hasta %d fotos de su historia.", recipeMediaMax))
		}
		if !r.IsNew() && len(files) == 0 && !slices.Contains(imageExt, strings.ToLower(filepath.Ext(r.GetString("file")))) {
			return fail("Solo se admiten imágenes " + imageRule.label + ".")
		}
	}
	for _, f := range files {
		if f.Size > maxImageSize {
			return fail("La imagen pesa demasiado: se admite hasta 2 MB.")
		}
		ok, err := fileIs(f.Reader, imageRule.mimes)
		if err != nil {
			return e.InternalServerError("", err)
		}
		if !ok {
			return fail("Tipo de archivo no admitido: se admite " + imageRule.label + ".")
		}
	}
	return e.Next()
}

// mediaLimits checks an uploaded media file against its note's kind: type (sniffed, like the file field does), size and count.
// A recipe's media items follow recipeMediaLimits.
func mediaLimits(e *core.RecordRequestEvent) error {
	if e.Record.GetString("recipe") != "" {
		return recipeMediaLimits(e)
	}
	note, err := e.App.FindRecordById("notes", e.Record.GetString("note"))
	if err != nil {
		return e.NotFoundError("", err)
	}
	fail := func(msg string) error {
		return apis.NewBadRequestError(msg, validation.Errors{"file": validation.NewError("validation_media_limit", msg)})
	}
	files := e.Record.GetUnsavedFiles("file")
	for _, f := range files {
		if f.Size <= maxImageSize {
			continue
		}
		image, err := fileIsImage(f.Reader)
		if err != nil {
			return e.InternalServerError("", err)
		}
		if image {
			return fail("La imagen pesa demasiado: se admite hasta 2 MB.")
		}
	}
	kind := note.GetString("kind")
	rule, limited := mediaRules[kind]
	if !limited || len(files) == 0 {
		return e.Next()
	}
	if rule.max == 0 {
		return fail("Este tipo de recuerdo no lleva archivos.")
	}
	if e.Record.IsNew() {
		n, err := mediaCount(e.App, note.Id)
		if err != nil {
			return e.InternalServerError("", err)
		}
		if n >= rule.max {
			return fail(fmt.Sprintf("Este recuerdo admite hasta %d archivo(s).", rule.max))
		}
		if kind == "video" && len(noteEmbeds(note)) > 0 {
			return fail("Un video lleva un archivo o un enlace, no ambos.")
		}
	}
	for _, f := range files {
		if f.Size > rule.maxSize {
			return fail("El archivo pesa demasiado: se admite " + rule.label + ".")
		}
		ok, err := fileIs(f.Reader, rule.mimes)
		if err != nil {
			return e.InternalServerError("", err)
		}
		if !ok {
			return fail("Tipo de archivo no admitido: se admite " + rule.label + ".")
		}
	}
	return e.Next()
}

// noteEmbeds: the note's stored embeds (already normalized by derive).
func noteEmbeds(note *core.Record) []embeds.Embed {
	list := []embeds.Embed{}
	note.UnmarshalJSONField("embeds", &list)
	return list
}

// fileIs sniffs an upload's content, the same way the file field validates it.
func fileIs(fr filesystem.FileReader, mimes []string) (bool, error) {
	rd, err := fr.Open()
	if err != nil {
		return false, err
	}
	defer rd.Close()
	mt, err := mimetype.DetectReader(rd)
	if err != nil {
		return false, err
	}
	return slices.ContainsFunc(mimes, mt.Is), nil
}

// fileIsImage: whether the content (sniffed, not the name) is an image of any type.
func fileIsImage(fr filesystem.FileReader) (bool, error) {
	rd, err := fr.Open()
	if err != nil {
		return false, err
	}
	defer rd.Close()
	mt, err := mimetype.DetectReader(rd)
	if err != nil {
		return false, err
	}
	return strings.HasPrefix(mt.String(), "image/"), nil
}

// Extensions of the stored files each kind takes (the type was checked at upload; this catches a later change of kind).
var (
	imageExt = []string{".jpg", ".jpeg", ".png", ".webp"}
	audioExt = []string{".mp3", ".wav", ".webm", ".ogg", ".oga", ".opus", ".m4a", ".mp4"}
)

// noteMissing: what a note needs before review (PRD-07), by kind (PRD-11).
func noteMissing(app core.App, r *core.Record) (validation.Errors, error) {
	errs := validation.Errors{}
	require := func(fields ...string) {
		for _, f := range fields {
			if strings.TrimSpace(r.GetString(f)) == "" {
				errs[f] = errRequired
			}
		}
	}
	kind := r.GetString("kind")
	switch kind {
	case "", "story", "memory", "poem":
		require("title", "kind", "body")
		return errs, nil
	case "quote":
		require("body")
		return errs, nil
	}

	media := []*core.Record{}
	if !r.IsNew() {
		var err error
		if media, err = app.FindAllRecords("media", dbx.HashExp{"note": r.Id}); err != nil {
			return nil, err
		}
	}
	missing := func(msg string) { errs["media"] = validation.NewError("validation_required", msg) }
	only := func(exts []string) bool {
		return !slices.ContainsFunc(media, func(m *core.Record) bool {
			return !slices.Contains(exts, strings.ToLower(filepath.Ext(m.GetString("file"))))
		})
	}
	switch kind {
	case "photo_set", "illustration_set":
		switch {
		case len(media) == 0 || len(media) > 5:
			missing("Sube de 1 a 5 imágenes.")
		case !only(imageExt):
			missing("Solo se admiten imágenes JPG, PNG o WebP.")
		case slices.ContainsFunc(media, func(m *core.Record) bool { return strings.TrimSpace(m.GetString("alt")) == "" }):
			missing("Cada imagen necesita su descripción.")
		}
	case "video":
		switch { // file and link together never get here: derive refuses that save
		case len(media)+len(noteEmbeds(r)) == 0:
			missing("Sube un video MP4 o pega un enlace de YouTube o Vimeo.")
		case len(media) > 1 || !only([]string{".mp4"}):
			missing("Sube un solo video MP4.")
		}
	case "audio":
		if len(media) != 1 || !only(audioExt) {
			missing("Sube un audio.")
		}
	}
	return errs, nil
}
