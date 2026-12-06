// Depth and parallax on the hero's photos (img-auto-parallax), an experiment behind NEXT_PUBLIC_HERO_PARALLAX.
// Pure, so the rule is tested without a browser (parallax.test.ts); useHeroParallax reads the browser and calls it.

/** The part of a GPUAdapter that matters here. */
type Adapter = { features: ReadonlySet<string>; info?: { isFallbackAdapter?: boolean } };

/** What decides it, read from the browser. `gpu` is `navigator.gpu`: undefined without WebGPU. */
export type ParallaxEnv = {
  flag: string | undefined;
  secure: boolean;
  reducedMotion: boolean;
  gpu: { requestAdapter(): Promise<Adapter | null> } | undefined;
};

/** Whether the hero gets the effect: the flag is "true", the page is a secure context (WebGPU needs one), the person
 *  didn't ask for less motion and the browser has a real WebGPU adapter with `shader-f16`. Without f16 the package
 *  would fetch another model (27 MB) from huggingface.co, and a fallback adapter (the CPU, e.g. SwiftShader) takes
 *  half a minute per photo. Anything else keeps the plain photo, and then the package, its model and ONNX Runtime's
 *  wasm are never downloaded. */
export async function heroParallaxEnabled({ flag, secure, reducedMotion, gpu }: ParallaxEnv) {
  if (flag !== "true" || !secure || reducedMotion || !gpu) return false;
  // A rejected request means the same as no adapter: WebGPU can't run here.
  const adapter = await gpu.requestAdapter().catch(() => null);
  return !!adapter && !adapter.info?.isFallbackAdapter && adapter.features.has("shader-f16");
}
