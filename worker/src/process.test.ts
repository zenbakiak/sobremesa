import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import type PocketBase from "pocketbase";
import type { Import } from "@sobremesa/shared";
import { documentText, processImport } from "./importer.ts";
import { docx, fakePb, pdf } from "./fixtures.ts";

const RECIPE = ["Machacado con huevo", "Desayuno norteno.", "Ingredientes", "- 100 g de machacado", "- 4 huevos",
  "- sal al gusto", "Preparacion", "1. Sofreir el machacado.", "2. Agregar los huevos."];

test("reads Markdown and plain text", async () => {
  const md = new TextEncoder().encode("# Título\n\nñandú").buffer as ArrayBuffer;
  assert.equal(await documentText("receta.MD", md), "# Título\n\nñandú");
  assert.equal(await documentText("receta.txt", md), "# Título\n\nñandú");
});

test("reads DOCX paragraphs", async () => {
  const text = await documentText("receta.docx", docx(RECIPE).buffer as ArrayBuffer);
  assert.match(text, /Machacado con huevo/);
  assert.match(text, /100 g de machacado/);
});

test("reads PDF text", async () => {
  const text = await documentText("receta.pdf", pdf(RECIPE).buffer as ArrayBuffer);
  assert.match(text, /Machacado con huevo/);
  assert.match(text, /4 huevos/);
});

// processImport -------------------------------------------------------------

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

function serveFile(data: Uint8Array, status = 200) {
  const seen: string[] = [];
  globalThis.fetch = (async (url: string) => {
    seen.push(String(url));
    return new Response(status === 200 ? new Blob([data as Uint8Array<ArrayBuffer>]) : "nope", { status });
  }) as typeof fetch;
  return seen;
}

const imp = (file: string) => ({ id: "imp1", user: "user1", file, collectionId: "c", collectionName: "imports" }) as Import;
const catalog = [
  { id: "ing_huevo", key: "huevo", name: { es: "Huevo" }, aliases: ["huevos"] },
  { id: "ing_carne", key: "carne_seca", name: { es: "Carne seca / Machacado" }, aliases: ["machacado"] },
];

test("a well-formed DOCX becomes a draft without an LLM", async () => {
  const urls = serveFile(docx(RECIPE));
  const { pb, calls } = fakePb({ ingredients: catalog });
  await processImport(pb as unknown as PocketBase, imp("machacado_abc1234567.docx"));

  assert.match(urls[0], /token=file-token/, "protected file is fetched with a file token");
  const states = calls.filter((c) => c.collection === "imports").map((c) => c.data?.status);
  assert.deepEqual(states, ["processing", "done"]);

  const recipe = calls.find((c) => c.collection === "recipes" && c.op === "create")!.data!;
  assert.equal(recipe.title, "Machacado con huevo");
  assert.equal(recipe.status, "draft");
  assert.equal(recipe.author, "user1");
  assert.equal(recipe.source, "Importado de machacado.docx", "PocketBase's random suffix is removed");
  const lines = recipe.ingredient_lines as { ingredient?: string; unit?: string }[];
  assert.deepEqual(lines.map((l) => l.ingredient), ["ing_carne", "ing_huevo", undefined]);

  const done = calls.at(-1)!.data!;
  assert.equal(done.recipe, "new_recipes");
  assert.equal(done.used_llm, false);
});

test("an unstructured document fails clearly when no LLM is configured", async () => {
  serveFile(new TextEncoder().encode("La abuela lo hacía con cariño y sin medidas."));
  const { pb, calls } = fakePb();
  await processImport(pb as unknown as PocketBase, imp("nota.txt"));
  const last = calls.at(-1)!;
  assert.equal(last.data!.status, "failed");
  assert.match(String(last.data!.error), /No se reconoció una receta/);
  assert.ok(!calls.some((c) => c.collection === "recipes"), "no recipe created");
});

test("a download error marks the import as failed", async () => {
  serveFile(new Uint8Array(), 404);
  const { pb, calls } = fakePb();
  await processImport(pb as unknown as PocketBase, imp("receta.md"));
  assert.equal(calls.at(-1)!.data!.status, "failed");
  assert.match(String(calls.at(-1)!.data!.error), /404/);
});
