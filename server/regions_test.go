package main

import (
	"slices"
	"testing"

	"github.com/labnl/sobremesa/server/migrations"
	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

// Migration 7: the region taxonomy is the 32 Mexican states.

func (e *env) regionKeys() []string {
	e.t.Helper()
	terms, err := e.app.FindRecordsByFilter("terms", "taxonomy.key = 'region'", "sort", 0, 0)
	if err != nil {
		e.t.Fatal(err)
	}
	keys := []string{}
	for _, t := range terms {
		if !t.GetBool("active") || t.GetString("parent") != "" {
			e.t.Errorf("state %s: active=%v parent=%q", t.GetString("key"), t.GetBool("active"), t.GetString("parent"))
		}
		keys = append(keys, t.GetString("key"))
	}
	return keys
}

// addTerm creates a term as an old seed or an admin would have.
func (e *env) addTerm(taxonomy, key, parent string) *core.Record {
	e.t.Helper()
	tax, _ := e.app.FindFirstRecordByData("taxonomies", "key", taxonomy)
	col, _ := e.app.FindCollectionByNameOrId("terms")
	t := core.NewRecord(col)
	t.Load(map[string]any{"taxonomy": tax.Id, "key": key, "name": map[string]string{"es": key, "en": key}, "parent": parent, "active": true})
	if err := e.app.Save(t); err != nil {
		e.t.Fatal(err)
	}
	return t
}

func TestRegionStates(t *testing.T) {
	e := newEnv(t)
	keys := e.regionKeys()
	if len(keys) != 32 || keys[0] != "aguascalientes" || keys[31] != "zacatecas" ||
		!contains(keys, "nuevo_leon") || !contains(keys, "ciudad_de_mexico") || contains(keys, "toscana") {
		t.Fatalf("region keys = %v", keys)
	}
	if !slices.IsSorted(keys) {
		t.Errorf("regions not alphabetical: %v", keys)
	}
}

func TestRegionCleanup(t *testing.T) {
	e := newEnv(t)
	nl, oaxaca, soup := e.termID("region", "nuevo_leon"), e.termID("region", "oaxaca"), e.termID("dish_type", "soup")
	citricola := e.addTerm("region", "citricola_nl", nl)
	sabinas := e.addTerm("region", "sabinas_hidalgo", citricola.Id) // grandchild of a state
	orphan := e.addTerm("region", "sur_nl", "")                     // known subregion that lost its parent
	toscana := e.addTerm("region", "toscana", "")
	firenze := e.addTerm("region", "firenze", toscana.Id)
	// A term of another taxonomy hanging from a region that goes away.
	other := e.addTerm("dish_type", "citrus_dish", citricola.Id)

	citrus := e.recipe("author", map[string]any{"title": "Citrus", "terms": []string{citricola.Id, soup}})
	both := e.recipe("author", map[string]any{"title": "Both", "terms": []string{nl, citricola.Id}})
	town := e.recipe("author", map[string]any{"title": "Sabinas", "terms": []string{sabinas.Id}})
	sur := e.recipe("author", map[string]any{"title": "Sur", "terms": []string{orphan.Id}})
	tuscan := e.recipe("author", map[string]any{"title": "Tuscan", "terms": []string{soup, toscana.Id, firenze.Id}})
	untouched := e.recipe("author", map[string]any{"title": "Oaxaca", "terms": []string{oaxaca}})
	note := e.note("author", map[string]any{"title": "Memoria", "terms": []string{toscana.Id, citricola.Id}})

	for run := 1; run <= 2; run++ {
		if err := migrations.NormalizeRegions(e.app); err != nil {
			t.Fatalf("run %d: %v", run, err)
		}
		for _, c := range []struct {
			r    *core.Record
			want []string
		}{
			{citrus, []string{nl, soup}},
			{both, []string{nl}},
			{sur, []string{nl}},
			{town, []string{nl}},
			{tuscan, []string{soup}},
			{untouched, []string{oaxaca}},
			{note, []string{nl}},
		} {
			if got := e.reload(c.r).GetStringSlice("terms"); !slices.Equal(got, c.want) {
				t.Errorf("run %d, %s terms = %v, want %v", run, c.r.GetString("title"), got, c.want)
			}
		}
		if keys := e.regionKeys(); len(keys) != 32 || contains(keys, "toscana") || contains(keys, "citricola_nl") {
			t.Fatalf("run %d, region keys = %v", run, keys)
		}
		if p := e.reload(other).GetString("parent"); p != nl {
			t.Errorf("run %d, child of a deleted region has parent %q, want Nuevo León", run, p)
		}
		if e.termID("region", "nuevo_leon") != nl {
			t.Error("Nuevo León changed id")
		}
	}
	if n, _ := e.app.CountRecords("terms", dbx.HashExp{"key": "firenze"}); n != 0 {
		t.Error("firenze not deleted")
	}
}
