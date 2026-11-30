import { expect, test } from "@playwright/test";
import { adminPb, seed } from "./seed";

// PRD-22, criterion 4: a save in PocketBase reaches the cached page right away (server/ writes sm:tag:<tag>, the
// cache handler of lib/cache-handler.ts drops the entries). Only with the cache on: `make dev-cache`, `make dev-server`
// with ENABLE_CACHE=true and CACHE_URL, and `ENABLE_CACHE=true CACHE_URL=… pnpm e2e cache` (Playwright starts the app
// with that environment). With the cache off there is nothing to test, so it is skipped (and in CI, which has no Valkey).
test.skip(process.env.ENABLE_CACHE !== "true", "la caché está apagada (ENABLE_CACHE)");

const slug = "e2e-receta-cache";

test("editar una receta publicada se ve en su página al siguiente GET, sin esperar el TTL", async ({
  page,
}) => {
  const pb = await adminPb();
  const { author } = await pb
    .collection("recipes")
    .getFirstListItem(pb.filter("slug = {:slug}", { slug: seed.recipe.slug }));
  const recipe = await pb
    .collection("recipes")
    .create({ slug, title: "e2e Receta en caché", status: "published", author });
  try {
    await page.goto(`/recetas/${slug}`);
    await expect(page.getByRole("heading", { level: 1, name: "e2e Receta en caché" })).toBeVisible();
    // A second visit is served from the cache (same title), then the save must replace it.
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "e2e Receta en caché" })).toBeVisible();

    await pb.collection("recipes").update(recipe.id, { title: "e2e Receta editada en caché" });
    // With `next start` the next GET already has it. `next dev` (what Playwright starts) puts a memory tier in front
    // of the handler that serves one stale copy while it checks Valkey, so it may take one more load: still seconds,
    // not the 10 min of the TTL.
    await expect(async () => {
      await page.goto(`/recetas/${slug}`);
      await expect(page.getByRole("heading", { level: 1, name: "e2e Receta editada en caché" })).toBeVisible({
        timeout: 1_000,
      });
    }).toPass({ timeout: 15_000 });
  } finally {
    await pb.collection("recipes").delete(recipe.id);
  }
});
