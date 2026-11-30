import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { server } from "@/lib/test/msw";
import { getAlbumRecipe, getFirstPage, getMemory } from "./memories-api";

const recipes = "*/api/collections/recipes/records";
const memories = "*/api/sobremesa/memories";
const boom = () => HttpResponse.json({ message: "boom" }, { status: 500 });
const missing = () => HttpResponse.json({ message: "not found" }, { status: 404 });

describe("memories-api", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("is null on a real 404 (the album or the memory doesn't exist)", async () => {
    server.use(
      http.get(recipes, () => HttpResponse.json({ page: 1, perPage: 1, items: [] })),
      http.get(memories, missing),
    );
    expect(await getAlbumRecipe("no-esta")).toBeNull();
    expect(await getMemory("no-esta")).toBeNull();
    expect(await getFirstPage("no-esta", undefined)).toBeNull();
  });

  it("degrades and logs on another error: no recipe, no memory, an empty board", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get(recipes, boom), http.get(memories, boom));
    expect(await getAlbumRecipe("caida")).toBeNull();
    expect(await getMemory("caida")).toBeNull();
    expect(await getFirstPage("caida", undefined)).toEqual({ items: [], next: null });
    expect(log).toHaveBeenCalledTimes(3);
  });

  it("throws another error with the edge on (PRD-22: a 5xx, never a 404 kept by Cloudflare)", async () => {
    vi.stubEnv("ENABLE_CACHE", "true");
    vi.stubEnv("CLOUDFLARE_ZONE_ID", "z1");
    server.use(http.get(recipes, boom), http.get(memories, boom));
    await expect(getAlbumRecipe("caida-borde")).rejects.toMatchObject({ status: 500 });
    await expect(getMemory("caida-borde")).rejects.toMatchObject({ status: 500 });
    await expect(getFirstPage("caida-borde", undefined)).rejects.toMatchObject({ status: 500 });
  });
});
