import { describe, expect, it, vi } from "vitest";
import { type ParallaxEnv, heroParallaxEnabled } from "./parallax";

const gpuWith = (features: string[], isFallbackAdapter = false) => ({
  requestAdapter: async () => ({ features: new Set(features), info: { isFallbackAdapter } }),
});
const env = (over: Partial<ParallaxEnv> = {}): ParallaxEnv => ({
  flag: "true",
  secure: true,
  reducedMotion: false,
  gpu: gpuWith(["shader-f16"]),
  ...over,
});

describe("heroParallaxEnabled", () => {
  it("turns on with the flag, a secure context, motion allowed and a WebGPU adapter with f16", async () => {
    expect(await heroParallaxEnabled(env())).toBe(true);
  });

  it("stays off without the flag, or with any other value, without asking the GPU", async () => {
    const requestAdapter = vi.fn(gpuWith(["shader-f16"]).requestAdapter);
    for (const flag of [undefined, "", "false", "1", "TRUE"])
      expect(await heroParallaxEnabled(env({ flag, gpu: { requestAdapter } }))).toBe(false);
    expect(requestAdapter).not.toHaveBeenCalled();
  });

  it("stays off over plain http and with reduced motion", async () => {
    expect(await heroParallaxEnabled(env({ secure: false }))).toBe(false);
    expect(await heroParallaxEnabled(env({ reducedMotion: true }))).toBe(false);
  });

  it("stays off without WebGPU, without an adapter, or when asking for one fails", async () => {
    expect(await heroParallaxEnabled(env({ gpu: undefined }))).toBe(false);
    expect(await heroParallaxEnabled(env({ gpu: { requestAdapter: async () => null } }))).toBe(false);
    const failing = { requestAdapter: () => Promise.reject(new Error("GPU process crashed")) };
    expect(await heroParallaxEnabled(env({ gpu: failing }))).toBe(false);
  });

  it("stays off on a fallback (CPU) adapter or one without shader-f16", async () => {
    expect(await heroParallaxEnabled(env({ gpu: gpuWith(["shader-f16"], true) }))).toBe(false);
    expect(await heroParallaxEnabled(env({ gpu: gpuWith([]) }))).toBe(false);
  });
});
