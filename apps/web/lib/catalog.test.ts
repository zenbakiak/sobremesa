import { test } from "node:test";
import assert from "node:assert/strict";
import { withOptions, type TaxonomyWithTerms } from "./catalog.ts";

test("withOptions hides taxonomies without active values", () => {
  const tx = (key: string, terms: number) => ({ key, terms: Array(terms).fill({}) }) as unknown as TaxonomyWithTerms;
  assert.deepEqual(withOptions([tx("season", 2), tx("diet", 0), tx("region", 1)]).map((x) => x.key), ["season", "region"]);
});
