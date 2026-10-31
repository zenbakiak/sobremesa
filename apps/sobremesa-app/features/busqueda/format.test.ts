import { describe, expect, it } from "vitest";
import type { RecipeCardData } from "@/components/RecipeCard";
import es from "@/messages/es.json";
import { resultsSummary } from "./format";

const items = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `r${i}` }) as RecipeCardData);

describe("resultsSummary", () => {
  it("says there are no results", () => {
    expect(resultsSummary({ items: [], page: 1, hasMore: false })).toBe(es["search.none"]);
  });

  it("counts a single page exactly, in singular and plural", () => {
    expect(resultsSummary({ items: items(1), page: 1, hasMore: false })).toBe("1 receta encontrada");
    expect(resultsSummary({ items: items(3), page: 1, hasMore: false })).toBe("3 recetas encontradas");
  });

  it("names the range when there are more pages", () => {
    expect(resultsSummary({ items: items(24), page: 1, hasMore: true })).toBe("Recetas 1 a 24");
    expect(resultsSummary({ items: items(5), page: 3, hasMore: false })).toBe("Recetas 49 a 53");
  });
});
