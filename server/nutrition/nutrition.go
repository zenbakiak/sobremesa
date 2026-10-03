// Package nutrition estimates a recipe's nutrition facts from its ingredient lines and the
// per-100 g values of the canonical ingredients (USDA FoodData Central, public domain).
// Deterministic and free: no LLM. Authors can override the result (recipes.nutrition_manual).
package nutrition

import (
	"math"
	"regexp"
	"sort"
	"strings"
	"unicode"

	"golang.org/x/text/unicode/norm"
)

// Fields, in display order. Units: kcal, grams, except sodium in milligrams.
var Fields = []string{"kcal", "protein", "carbs", "sugars", "fat", "sat_fat", "fiber", "sodium_mg"}

// Values is one set of nutrition facts keyed by Fields. A missing key means unknown.
type Values map[string]float64

// Line is the part of a recipes.ingredient_lines entry the calculation needs.
type Line struct {
	Quantity   *float64 `json:"quantity,omitempty"`
	Unit       string   `json:"unit,omitempty"`
	Ingredient string   `json:"ingredient,omitempty"`
	Text       string   `json:"text"`
}

// Ingredient is the part of an ingredients record the calculation needs.
type Ingredient struct {
	Nutrients map[string]*float64 // per 100 g; nil = not reported by USDA (counted as 0)
	Units     map[string]float64  // grams per household unit: {"taza": 125, "pieza": 110, "ml": 1.03}
}

// Facts is what gets stored in recipes.nutrition.
type Facts struct {
	PerServing Values   `json:"per_serving"`
	Per100g    Values   `json:"per_100g"`
	TotalGrams float64  `json:"total_g"`
	Servings   int      `json:"servings"`
	Counted    int      `json:"counted"`    // lines included in the estimate
	Quantified int      `json:"quantified"` // lines with a quantity (lines like "sal al gusto" are ignored)
	Missing    []string `json:"missing"`    // quantified lines that could not be converted
}

// Volume units in ml, used when an ingredient knows its density (Units["ml"], grams per ml)
// but not the household unit itself.
var volumeMl = map[string]float64{"ml": 1, "l": 1000, "taza": 240, "cda": 15, "cdita": 5}

var massG = map[string]float64{"g": 1, "kg": 1000, "lb": 453.6, "oz": 28.35}

// Grams converts a line's quantity to grams. ok=false when the unit has no known equivalence.
func Grams(qty float64, unit string, ing Ingredient) (float64, bool) {
	if g, ok := massG[unit]; ok {
		return qty * g, true
	}
	if unit == "" {
		unit = "pieza" // "2 cebollas", "4 huevos"
	}
	if g, ok := ing.Units[unit]; ok {
		return qty * g, true
	}
	if ml, ok := volumeMl[unit]; ok {
		density, ok := ing.Units["ml"]
		if !ok && (unit == "ml" || unit == "l") {
			density, ok = 1, true // ponytail: liquids by volume default to water density
		}
		if ok {
			return qty * ml * density, true
		}
	}
	return 0, false
}

// Compute adds up the lines. servings ≤ 0 leaves PerServing empty.
func Compute(lines []Line, catalog map[string]Ingredient, servings int) Facts {
	f := Facts{Servings: servings, PerServing: Values{}, Per100g: Values{}, Missing: []string{}}
	total := Values{}
	for _, l := range lines {
		if l.Quantity == nil || *l.Quantity <= 0 {
			continue
		}
		f.Quantified++
		ing, ok := catalog[l.Ingredient]
		if !ok || len(ing.Nutrients) == 0 {
			f.Missing = append(f.Missing, l.Text)
			continue
		}
		g, ok := Grams(*l.Quantity, l.Unit, ing)
		if !ok {
			f.Missing = append(f.Missing, l.Text)
			continue
		}
		f.Counted++
		f.TotalGrams += g
		for _, k := range Fields {
			if v := ing.Nutrients[k]; v != nil {
				total[k] += *v * g / 100
			}
		}
	}
	f.TotalGrams = math.Round(f.TotalGrams)
	if f.Counted == 0 {
		return f
	}
	for _, k := range Fields {
		if f.TotalGrams > 0 {
			f.Per100g[k] = round(k, total[k]*100/f.TotalGrams)
		}
		if servings > 0 {
			f.PerServing[k] = round(k, total[k]/float64(servings))
		}
	}
	return f
}

// Rescale derives per-100 g values from manually entered per-serving values,
// using the weight of the last automatic estimate.
func Rescale(f Facts, servings int) Facts {
	f.Per100g = Values{}
	f.Servings = servings
	if f.TotalGrams <= 0 || servings <= 0 {
		return f
	}
	for k, v := range f.PerServing {
		f.Per100g[k] = round(k, v*float64(servings)*100/f.TotalGrams)
	}
	return f
}

func round(field string, v float64) float64 {
	if field == "kcal" || field == "sodium_mg" {
		return math.Round(v)
	}
	return math.Round(v*10) / 10
}

// ---------------------------------------------------------------------------
// Matching free text to the catalog, for lines saved without an ingredient link.
// ---------------------------------------------------------------------------

// Fold lowercases and strips accents: "Jitomate Picado" -> "jitomate picado".
func Fold(s string) string {
	var b strings.Builder
	for _, r := range norm.NFD.String(strings.ToLower(s)) {
		if !unicode.Is(unicode.Mn, r) {
			b.WriteRune(r)
		}
	}
	return b.String()
}

// Matcher finds the canonical ingredient named in a line of text, preferring the longest name
// ("nuez de castilla" over "nuez"), accent-insensitive and tolerant of plurals.
type Matcher struct {
	forms []form
}

type form struct {
	re *regexp.Regexp
	n  int
	id string
}

// NewMatcher takes id -> names (key, Spanish name, aliases).
func NewMatcher(names map[string][]string) *Matcher {
	m := &Matcher{}
	for id, ns := range names {
		for _, n := range ns {
			for _, part := range strings.Split(n, "/") {
				f := strings.TrimSpace(Fold(strings.ReplaceAll(part, "_", " ")))
				if len(f) < 3 {
					continue
				}
				// every word may be plural: "chile poblano" matches "chiles poblanos"
				words := strings.Fields(f)
				for i, w := range words {
					if strings.HasSuffix(w, "z") {
						words[i] = regexp.QuoteMeta(w[:len(w)-1]) + `(z|ces)` // nuez/nueces
					} else {
						words[i] = regexp.QuoteMeta(w) + `(e?s)?` // ajo/ajos, limón/limones
					}
				}
				re := regexp.MustCompile(`\b` + strings.Join(words, `\s+`) + `\b`)
				m.forms = append(m.forms, form{re, len(f), id})
			}
		}
	}
	sort.Slice(m.forms, func(i, j int) bool { return m.forms[i].n > m.forms[j].n })
	return m
}

// Match returns the ingredient id named in text, or "".
func (m *Matcher) Match(text string) string {
	t := Fold(text)
	for _, f := range m.forms {
		if f.re.MatchString(t) {
			return f.id
		}
	}
	return ""
}
