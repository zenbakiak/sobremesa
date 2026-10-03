// Local multilingual embeddings (no API cost). Same model family as Linkeer: 384 dims, es+en.
// Changing MODEL means re-embedding everything: clear recipe_index.vector.

import { env, pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers";

export const MODEL = process.env.EMBED_MODEL ?? "Xenova/paraphrase-multilingual-MiniLM-L12-v2";
if (process.env.MODELS_DIR) env.cacheDir = process.env.MODELS_DIR;

let extractor: Promise<FeatureExtractionPipeline> | undefined;

export async function embed(texts: string[]): Promise<number[][]> {
  extractor ??= pipeline("feature-extraction", MODEL, { dtype: "q8" });
  const out = await (await extractor)(texts, { pooling: "mean", normalize: true });
  return out.tolist() as number[][];
}
