// What an author can do with a recipe or memory of their list, by status (PRD-07 §2 and §6). The server enforces
// the same moves (authorTransitions in server/recipes.go, for both). Tested in actions.test.ts.

import type { RecipeStatus } from "@sobremesa/shared";
import { type ContentKind, editHref, siteHref } from "./kinds";
import type { MyItem } from "./queries";

/** `label` is a key of messages/es.json. A `status` action moves the record; `confirm` asks first. */
export type RowAction =
  | { kind: "link"; label: string; href: string }
  | { kind: "status"; label: string; to: RecipeStatus; confirm?: boolean };

export function rowActions(
  kind: ContentKind,
  item: Pick<MyItem, "id" | "slug" | "status" | "expand">,
): RowAction[] {
  const edit = editHref(kind, item);
  switch (item.status) {
    case "draft":
      return [
        ...(edit ? [{ kind: "link", label: "myRecipes.edit", href: edit } as const] : []),
        { kind: "status", label: "myRecipes.archive", to: "archived" },
      ];
    case "in_review":
      // The recipe stepper shows a recipe in review read-only; the album form opens only drafts.
      return [
        ...(edit && kind.collection === "recipes"
          ? [{ kind: "link", label: "myRecipes.view", href: edit } as const]
          : []),
        { kind: "status", label: "myRecipes.withdraw", to: "draft" },
      ];
    case "published":
      return [
        { kind: "link", label: "myRecipes.viewOnSite", href: siteHref(kind, item.slug) },
        { kind: "status", label: "myRecipes.unpublish", to: "draft", confirm: true },
      ];
    case "archived":
      return [{ kind: "status", label: "myRecipes.restore", to: "draft" }];
  }
}
