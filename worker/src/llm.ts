// Optional LLM step of the importer. Called once per document, only when the
// deterministic parser is not confident. LLM_PROVIDER = none | anthropic | ollama.

import Anthropic from "@anthropic-ai/sdk";

export interface LlmRecipe {
  title: string;
  summary: string;
  servings: number | null;
  prep_minutes: number | null;
  cook_minutes: number | null;
  ingredients: { group: string | null; quantity: number | null; unit: string | null; name: string; note: string | null }[];
  steps: string[];
  terms: string[]; // "taxonomy:key"
}

/** Longest document sent to the model; longer ones fail instead of being silently cut. */
export const MAX_CHARS = 40_000;

const provider = process.env.LLM_PROVIDER ?? "none";
export const llmEnabled = provider !== "none";

function schema(allowedTerms: string[]) {
  const nullable = (type: string) => ({ type: [type, "null"] });
  return {
    type: "object",
    additionalProperties: false,
    required: ["title", "summary", "servings", "prep_minutes", "cook_minutes", "ingredients", "steps", "terms"],
    properties: {
      title: { type: "string" },
      summary: { type: "string" },
      servings: nullable("number"),
      prep_minutes: nullable("number"),
      cook_minutes: nullable("number"),
      ingredients: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["group", "quantity", "unit", "name", "note"],
          properties: {
            group: nullable("string"),
            quantity: nullable("number"),
            unit: nullable("string"),
            name: { type: "string" },
            note: nullable("string"),
          },
        },
      },
      steps: { type: "array", items: { type: "string" } },
      terms: { type: "array", items: { type: "string", enum: allowedTerms } },
    },
  };
}

const SYSTEM = `Eres el editor de un recetario comunitario de cocina tradicional de Nuevo León, México.
Recibes el texto de una receta extraído de un documento (puede venir desordenado).
Devuelve la receta estructurada, en español, sin inventar ingredientes, cantidades ni pasos que no estén en el texto.
- Cantidades como número decimal (1/2 -> 0.5). Si no hay cantidad, null.
- Unidades en su forma corta: g, kg, ml, l, taza, cda, cdita, lb, oz, pieza, diente, pizca, rama, hoja, lata, manojo, rebanada, paquete. Si no hay unidad, null.
- "name" es solo el ingrediente (ej. "harina de trigo"); preparaciones como "picado" van en "note".
- Cada paso es una instrucción completa, sin numerar.
- "terms": elige solo las clasificaciones que el texto justifique claramente.`;

export async function structureWithLLM(text: string, allowedTerms: string[]): Promise<LlmRecipe> {
  if (text.length > MAX_CHARS) throw new Error(`Documento demasiado largo para el asistente (${text.length} caracteres, máximo ${MAX_CHARS}).`);
  const format = { type: "json_schema" as const, schema: schema(allowedTerms) };

  if (provider === "anthropic") {
    const client = new Anthropic();
    const res = await client.messages.create({
      model: process.env.LLM_MODEL ?? "claude-haiku-4-5",
      max_tokens: 8000,
      system: SYSTEM,
      messages: [{ role: "user", content: text }],
      output_config: { format },
    });
    const block = res.content.find((b) => b.type === "text");
    if (!block || block.type !== "text") throw new Error(`Respuesta vacía del modelo (${res.stop_reason}).`);
    return JSON.parse(block.text) as LlmRecipe;
  }

  if (provider === "ollama") {
    const res = await fetch(`${process.env.OLLAMA_URL ?? "http://127.0.0.1:11434"}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: process.env.LLM_MODEL ?? "qwen3:8b",
        stream: false,
        format: format.schema,
        messages: [{ role: "system", content: SYSTEM }, { role: "user", content: text }],
      }),
    });
    if (!res.ok) throw new Error(`Ollama respondió ${res.status}`);
    const data = (await res.json()) as { message: { content: string } };
    return JSON.parse(data.message.content) as LlmRecipe;
  }

  throw new Error(`LLM_PROVIDER desconocido: ${provider}`);
}
