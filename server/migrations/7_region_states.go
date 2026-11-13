package migrations

import (
	"encoding/json"
	"fmt"
	"maps"
	"slices"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
)

// The region taxonomy becomes the 32 Mexican states (municipalities will be child terms of a state).
// Down is a no-op: the deleted subregions and foreign regions, and which records had them, can't be rebuilt.
func init() {
	m.Register(NormalizeRegions, nil)
}

// mexicanStates in alphabetical order: [key, es, en].
var mexicanStates = [][3]string{
	{"aguascalientes", "Aguascalientes", "Aguascalientes"},
	{"baja_california", "Baja California", "Baja California"},
	{"baja_california_sur", "Baja California Sur", "Baja California Sur"},
	{"campeche", "Campeche", "Campeche"},
	{"chiapas", "Chiapas", "Chiapas"},
	{"chihuahua", "Chihuahua", "Chihuahua"},
	{"ciudad_de_mexico", "Ciudad de México", "Mexico City"},
	{"coahuila", "Coahuila", "Coahuila"},
	{"colima", "Colima", "Colima"},
	{"durango", "Durango", "Durango"},
	{"estado_de_mexico", "Estado de México", "State of Mexico"},
	{"guanajuato", "Guanajuato", "Guanajuato"},
	{"guerrero", "Guerrero", "Guerrero"},
	{"hidalgo", "Hidalgo", "Hidalgo"},
	{"jalisco", "Jalisco", "Jalisco"},
	{"michoacan", "Michoacán", "Michoacán"},
	{"morelos", "Morelos", "Morelos"},
	{"nayarit", "Nayarit", "Nayarit"},
	{"nuevo_leon", "Nuevo León", "Nuevo León"},
	{"oaxaca", "Oaxaca", "Oaxaca"},
	{"puebla", "Puebla", "Puebla"},
	{"queretaro", "Querétaro", "Querétaro"},
	{"quintana_roo", "Quintana Roo", "Quintana Roo"},
	{"san_luis_potosi", "San Luis Potosí", "San Luis Potosí"},
	{"sinaloa", "Sinaloa", "Sinaloa"},
	{"sonora", "Sonora", "Sonora"},
	{"tabasco", "Tabasco", "Tabasco"},
	{"tamaulipas", "Tamaulipas", "Tamaulipas"},
	{"tlaxcala", "Tlaxcala", "Tlaxcala"},
	{"veracruz", "Veracruz", "Veracruz"},
	{"yucatan", "Yucatán", "Yucatán"},
	{"zacatecas", "Zacatecas", "Zacatecas"},
}

// Seeded Nuevo León subregions (seed_taxonomy.json), in case one lost its parent.
var knownSubregions = map[string]string{
	"area_metropolitana_mty": "nuevo_leon", "citricola_nl": "nuevo_leon", "sur_nl": "nuevo_leon",
	"norte_nl": "nuevo_leon", "oriente_nl": "nuevo_leon",
}

// NormalizeRegions leaves the region taxonomy with exactly the 32 states: an existing state term (same key or same
// Spanish name) keeps its id and gets the state's key. Recipes and notes tagged with any other region
// get its state instead (parent chain or known subregion) or lose the term (foreign regions); then those terms are
// deleted. Records are rewritten with SQL so no recipe hook (slug, nutrition, reindex) runs. Idempotent.
func NormalizeRegions(app core.App) error {
	return app.RunInTransaction(func(tx core.App) error {
		termCol, err := tx.FindCollectionByNameOrId("terms")
		if err != nil {
			return err
		}

		tax, err := tx.FindFirstRecordByData("taxonomies", "key", "region")
		if err != nil {
			return fmt.Errorf("region taxonomy: %w", err)
		}
		existing, err := tx.FindAllRecords("terms", dbx.HashExp{"taxonomy": tax.Id})
		if err != nil {
			return err
		}
		byID := map[string]*core.Record{}
		for _, t := range existing {
			byID[t.Id] = t
		}

		// 1. States: reuse a matching term or create it.
		stateIDs := map[string]string{} // state key -> term id
		for i, s := range mexicanStates {
			term := findState(existing, s)
			if term == nil {
				term = core.NewRecord(termCol)
				term.Set("taxonomy", tax.Id)
			}
			term.Set("key", s[0])
			term.Set("name", map[string]string{"es": s[1], "en": s[2]})
			term.Set("sort", i)
			term.Set("active", true)
			term.Set("parent", "")
			if err := tx.Save(term); err != nil {
				return fmt.Errorf("region %s: %w", s[0], err)
			}
			stateIDs[s[0]] = term.Id
			byID[term.Id] = term
		}
		isState := map[string]bool{}
		for _, id := range stateIDs {
			isState[id] = true
		}

		// 2. Every other region term maps to its state, or to "" (no state).
		replace := map[string]string{}
		for id, t := range byID {
			if isState[id] {
				continue
			}
			replace[id] = stateOf(t, byID, isState, stateIDs)
		}

		// 3. Rewrite recipes.terms and notes.terms.
		touched := map[string]int{}
		for _, table := range []string{"recipes", "notes"} {
			n, err := replaceTerms(tx, table, replace)
			if err != nil {
				return err
			}
			touched[table] = n
		}

		// 4. Terms (of any taxonomy) whose parent is going away hang from its state, or from nothing.
		children, err := tx.FindAllRecords("terms", dbx.NewExp("parent != ''"))
		if err != nil {
			return err
		}
		reparented := 0
		for _, c := range children {
			to, gone := replace[c.GetString("parent")]
			if !gone {
				continue
			}
			if _, alsoGone := replace[c.Id]; alsoGone {
				continue
			}
			c.Set("parent", to)
			if err := tx.Save(c); err != nil {
				return err
			}
			reparented++
		}

		// 5. Delete the non-state terms (PocketBase clears parent links among them).
		for _, id := range slices.Sorted(maps.Keys(replace)) {
			if err := tx.Delete(byID[id]); err != nil {
				return fmt.Errorf("delete region %s: %w", byID[id].GetString("key"), err)
			}
		}
		app.Logger().Info("region states migration",
			"recipes", touched["recipes"], "notes", touched["notes"],
			"deletedTerms", len(replace), "reparentedTerms", reparented)
		return nil
	})
}

func findState(terms []*core.Record, s [3]string) *core.Record {
	for _, t := range terms {
		if t.GetString("key") == s[0] {
			return t
		}
	}
	for _, t := range terms {
		var name map[string]string
		t.UnmarshalJSONField("name", &name)
		if name["es"] == s[1] {
			return t
		}
	}
	return nil
}

// stateOf walks up the parent chain to a state; falls back to the known subregions; "" if none.
func stateOf(t *core.Record, byID map[string]*core.Record, isState map[string]bool, stateIDs map[string]string) string {
	for cur, seen := t, map[string]bool{}; cur != nil && !seen[cur.Id]; cur = byID[cur.GetString("parent")] {
		seen[cur.Id] = true
		if isState[cur.Id] {
			return cur.Id
		}
	}
	return stateIDs[knownSubregions[t.GetString("key")]]
}

// replaceTerms rewrites the terms of every row of table that has a key of replace; returns how many rows changed.
func replaceTerms(app core.App, table string, replace map[string]string) (int, error) {
	var rows []struct {
		Id    string `db:"id"`
		Terms string `db:"terms"`
	}
	if err := app.DB().Select("id", "terms").From(table).All(&rows); err != nil {
		return 0, err
	}
	n := 0
	for _, r := range rows {
		var ids []string
		if r.Terms == "" || json.Unmarshal([]byte(r.Terms), &ids) != nil {
			continue // empty or a single non-array value: not a region list we wrote
		}
		out, changed := []string{}, false
		for _, id := range ids {
			if to, ok := replace[id]; ok {
				changed, id = true, to
			}
			if id != "" && !slices.Contains(out, id) {
				out = append(out, id)
			}
		}
		if !changed {
			continue
		}
		j, _ := json.Marshal(out)
		if _, err := app.DB().Update(table, dbx.Params{"terms": string(j)}, dbx.HashExp{"id": r.Id}).Execute(); err != nil {
			return n, fmt.Errorf("%s %s: %w", table, r.Id, err)
		}
		n++
	}
	return n, nil
}
