// Texts of /buscar that depend on the results. Tested in format.test.ts.

import { t, tn } from "@/lib/i18n";
import { SEARCH_PER_PAGE, type SearchResult } from "./queries";

/** How many recipes were found. The API has no total, so a search with more than one page names the range shown
 *  ("Recetas 25 a 48") and a single page the exact count. */
export function resultsSummary({ items, page, hasMore }: SearchResult) {
  if (items.length === 0) return t("search.none");
  if (page === 1 && !hasMore) return tn("search.count", items.length);
  const from = (page - 1) * SEARCH_PER_PAGE + 1;
  return t("search.range", { from, to: from + items.length - 1 });
}
