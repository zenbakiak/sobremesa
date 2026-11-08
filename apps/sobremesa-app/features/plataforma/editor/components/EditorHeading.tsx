"use client";

import { usePathname } from "next/navigation";
import { t } from "@/lib/i18n";

/** "Nueva receta" or "Editar receta" (or memoria) after the URL: creating the draft moves /new to /editar without
 *  remounting. */
export function EditorHeading({ messages }: { messages: "recipeForm" | "memoryForm" }) {
  return t(`${messages}.${usePathname().endsWith("/new") ? "newTitle" : "editTitle"}`);
}
