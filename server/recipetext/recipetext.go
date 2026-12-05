// Package recipetext composes the short text of a recipe that the worker embeds (recipe_index.text): title,
// summary, classification names and ingredient lines. MiniLM reads ~128 tokens, so the story and the steps stay out
// of it (they would dilute the vector); full-text search indexes them (../search.go).
package recipetext

import (
	"slices"
	"strings"

	"github.com/pocketbase/pocketbase/core"
)

// Embed is the text whose vector represents recipe r.
func Embed(app core.App, r *core.Record) string {
	parts := []string{r.GetString("title"), r.GetString("summary")}
	if terms, err := app.FindRecordsByIds("terms", r.GetStringSlice("terms")); err == nil {
		for _, t := range terms {
			var name map[string]string
			t.UnmarshalJSONField("name", &name)
			parts = append(parts, name["es"])
		}
	}
	var lines []struct {
		Text string `json:"text"`
	}
	r.UnmarshalJSONField("ingredient_lines", &lines)
	for _, l := range lines {
		parts = append(parts, l.Text)
	}
	return strings.Join(slices.DeleteFunc(parts, func(s string) bool { return strings.TrimSpace(s) == "" }), "\n")
}
