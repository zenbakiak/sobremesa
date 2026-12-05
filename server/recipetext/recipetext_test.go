package recipetext_test

import (
	"testing"

	_ "github.com/labnl/sobremesa/server/migrations" // schema and taxonomy
	"github.com/labnl/sobremesa/server/recipetext"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tests"
)

func TestEmbedKeepsTitleSummaryTermsAndIngredients(t *testing.T) {
	app, err := tests.NewTestApp(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer app.Cleanup()
	winter, err := app.FindFirstRecordByFilter("terms", "taxonomy.key = 'season' && key = 'winter'")
	if err != nil {
		t.Fatal(err)
	}
	recipes, err := app.FindCollectionByNameOrId("recipes")
	if err != nil {
		t.Fatal(err)
	}
	r := core.NewRecord(recipes)
	r.Load(map[string]any{
		"title": "Caldo de res", "summary": "", "story": "La abuela lo hacía", "instructions": "Hervir",
		"terms":            []string{winter.Id},
		"ingredient_lines": []map[string]any{{"text": "1 kg de chambarete"}, {"text": " "}},
	})
	if got := recipetext.Embed(app, r); got != "Caldo de res\nInvierno\n1 kg de chambarete" {
		t.Fatalf("Embed = %q", got)
	}
}
