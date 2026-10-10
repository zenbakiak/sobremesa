// llm.ts reads LLM_PROVIDER when it loads, so each provider is tested in a fresh import.
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; delete process.env.LLM_PROVIDER; });

async function load(provider: string) {
  process.env.LLM_PROVIDER = provider;
  return import(`./llm.ts?provider=${provider}&n=${Math.random()}`) as Promise<typeof import("./llm.ts")>;
}

const answer = {
  title: "Glorias", summary: "", servings: 20, prep_minutes: null, cook_minutes: 40,
  ingredients: [{ group: null, quantity: 1, unit: "l", name: "leche de cabra", note: null }],
  steps: ["Hervir."], terms: ["dish_type:dessert"],
};

test("disabled by default", async () => {
  const llm = await load("none");
  assert.equal(llm.llmEnabled, false);
});

test("ollama: sends the schema with the allowed classifications and parses the reply", async () => {
  const llm = await load("ollama");
  let sent: { model: string; format: { properties: { terms: { items: { enum: string[] } } } }; messages: { role: string; content: string }[] } | undefined;
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    sent = JSON.parse(String(init.body));
    return Response.json({ message: { content: JSON.stringify(answer) } });
  }) as typeof fetch;

  const out = await llm.structureWithLLM("texto de la receta", ["dish_type:dessert", "season:navidad_mx"]);
  assert.deepEqual(out, answer);
  assert.deepEqual(sent!.format.properties.terms.items.enum, ["dish_type:dessert", "season:navidad_mx"]);
  assert.equal(sent!.messages.at(-1)!.content, "texto de la receta");
});

test("ollama: HTTP errors surface", async () => {
  const llm = await load("ollama");
  globalThis.fetch = (async () => new Response("down", { status: 503 })) as typeof fetch;
  await assert.rejects(llm.structureWithLLM("x", []), /503/);
});

test("long documents are rejected, never truncated", async () => {
  const llm = await load("ollama");
  globalThis.fetch = (async () => assert.fail("must not call the model")) as typeof fetch;
  await assert.rejects(llm.structureWithLLM("a".repeat(llm.MAX_CHARS + 1), []), /demasiado largo/);
});

test("unknown providers fail loudly", async () => {
  const llm = await load("gpt");
  await assert.rejects(llm.structureWithLLM("x", []), /desconocido/);
});
