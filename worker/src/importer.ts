// Turns an uploaded document (imports collection) into a draft recipe.
// Flow: extract text -> deterministic parse -> (only if unsure) one LLM call -> draft recipe.

import { extractText } from "unpdf";
import mammoth from "mammoth";
import type PocketBase from "pocketbase";
import {
  matchIngredient, normalizeUnit, parseRecipeText,
  type Import, type Ingredient, type IngredientLine, type ParsedRecipe, type Term, type Taxonomy,
} from "@sobremesa/shared";
import { llmEnabled, structureWithLLM, type LlmRecipe } from "./llm.ts";

export async function documentText(name: string, data: ArrayBuffer): Promise<string> {
  const ext = name.toLowerCase().split(".").pop();
  if (ext === "pdf") return (await extractText(new Uint8Array(data), { mergePages: true })).text;
  if (ext === "docx") return (await mammoth.extractRawText({ buffer: Buffer.from(data) })).value;
  return new TextDecoder().decode(data);
}

export function fromLlm(r: LlmRecipe): ParsedRecipe {
  return {
    title: r.title,
    summary: r.summary,
    servings: r.servings ?? undefined,
    prep_minutes: r.prep_minutes ?? undefined,
    cook_minutes: r.cook_minutes ?? undefined,
    instructions: r.steps.map((s, i) => `${i + 1}. ${s}`).join("\n"),
    ingredient_lines: r.ingredients.map((i) => ({
      name: i.name,
      text: [i.quantity, i.unit, i.unit || i.quantity ? `de ${i.name}` : i.name].filter((x) => x != null && x !== "").join(" "),
      ...(i.quantity != null && { quantity: i.quantity }),
      ...(i.unit && { unit: normalizeUnit(i.unit) ?? i.unit }),
      ...(i.note && { note: i.note }),
      ...(i.group && { group: i.group }),
    })),
    confident: true,
  };
}

/** Builds the recipes record payload: links ingredient lines to the catalog. */
export function toRecipePayload(p: ParsedRecipe, catalog: Ingredient[], author: string, termIds: string[], source: string) {
  const ingredient_lines: IngredientLine[] = p.ingredient_lines.map(({ name, ...line }) => {
    const match = matchIngredient(name, catalog);
    return match ? { ...line, ingredient: match.id } : line;
  });
  return {
    title: p.title.slice(0, 200),
    summary: p.summary.slice(0, 600),
    instructions: p.instructions,
    ingredient_lines,
    terms: termIds,
    prep_minutes: p.prep_minutes ?? 0,
    cook_minutes: p.cook_minutes ?? 0,
    servings: p.servings ?? 0,
    source,
    status: "draft",
    author,
  };
}

export async function processImport(pb: PocketBase, imp: Import): Promise<void> {
  await pb.collection("imports").update(imp.id, { status: "processing" });
  try {
    const token = await pb.files.getToken();
    const res = await fetch(pb.files.getURL(imp, imp.file, { token }));
    if (!res.ok) throw new Error(`No se pudo descargar el archivo (${res.status}).`);
    const text = await documentText(imp.file, await res.arrayBuffer());

    let parsed = parseRecipeText(text);
    let termIds: string[] = [];
    let usedLlm = false;
    if (!parsed.confident && llmEnabled) {
      const terms = await pb.collection("terms").getFullList<Term & { expand: { taxonomy: Taxonomy } }>({ expand: "taxonomy", filter: "active = true" });
      const byKey = new Map(terms.map((t) => [`${t.expand.taxonomy.key}:${t.key}`, t.id]));
      const llm = await structureWithLLM(text, [...byKey.keys()]);
      parsed = fromLlm(llm);
      termIds = llm.terms.map((k) => byKey.get(k)).filter((id): id is string => !!id);
      usedLlm = true;
    }
    if (!parsed.title || parsed.ingredient_lines.length === 0) {
      throw new Error("No se reconoció una receta (título, ingredientes y preparación).");
    }

    const catalog = await pb.collection("ingredients").getFullList<Ingredient>();
    const recipe = await pb.collection("recipes").create(
      toRecipePayload(parsed, catalog, imp.user, termIds, `Importado de ${imp.file.replace(/_[a-z0-9]{10}(\.\w+)$/, "$1")}`),
    );
    await pb.collection("imports").update(imp.id, { status: "done", recipe: recipe.id, used_llm: usedLlm, error: "" });
  } catch (err) {
    await pb.collection("imports").update(imp.id, { status: "failed", error: String((err as Error).message ?? err).slice(0, 2000) });
  }
}
