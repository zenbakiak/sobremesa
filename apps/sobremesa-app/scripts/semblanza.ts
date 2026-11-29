// Builds the two backgrounds of the recipe page added by PRD-18 (RecipeDetailV4.png) from
// docs/diseno/assets/recipe-show/, faded into the color they sit on as the capture shows them, so the page only
// paints them, repeated:
// - public/semblanza-mosaico.webp: the tiles behind the story (in color, at 10 % over the page's crema #fcf9e9).
//   800 px for 4 × 3 tiles: shown 400 px wide (a tile is ~100 px in the 1440 px frame), so at 2×.
// - public/recuerdo-mosaicos.webp: the rosettes behind "¿Esta receta te evocó algún recuerdo?" (gray at 5 % over the
//   recipe body's peach #feeee2). 2464 px: shown 1232 px wide (a rosette every ~205 px of the frame), at 2×.
// They have to stay under the 250 KB budget for public/.
// Run from apps/sobremesa-app: `node scripts/semblanza.ts`
import { fileURLToPath } from "node:url";
import sharp, { type OutputInfo } from "sharp";

const src = (name: string) =>
  fileURLToPath(new URL(`../../../docs/diseno/assets/recipe-show/${name}`, import.meta.url));
const out = (name: string) => fileURLToPath(new URL(`../public/${name}`, import.meta.url));

const report = (name: string, info: OutputInfo) =>
  console.log(`${out(name)}: ${info.width}×${info.height}, ${Math.round(info.size / 1024)} KB`);

/** `pattern` (RGBA) laid at `strength` over `base`, pixel by pixel; `gray` drops its color first. */
async function fade(name: string, width: number, base: number[], strength: number, gray: boolean) {
  const { data, info } = await sharp(src(name))
    .resize(width)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const mixed = Buffer.alloc(info.width * info.height * 3);
  for (let p = 0; p < info.width * info.height; p++) {
    const [r, g, b, a] = data.subarray(p * 4, p * 4 + 4);
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    const k = (strength * a) / 255;
    [r, g, b].forEach((v, c) => {
      mixed[p * 3 + c] = Math.round((gray ? luma : v) * k + base[c] * (1 - k));
    });
  }
  return sharp(mixed, { raw: { width: info.width, height: info.height, channels: 3 } }).webp({
    quality: 80,
    effort: 6,
  });
}

report(
  "semblanza-mosaico.webp",
  await (
    await fade("mosaico-semblanza.png", 800, [252, 249, 233], 0.1, false)
  ).toFile(out("semblanza-mosaico.webp")),
);
report(
  "recuerdo-mosaicos.webp",
  await (
    await fade("mosaicos-recuerdo.png", 2464, [254, 238, 226], 0.05, true)
  ).toFile(out("recuerdo-mosaicos.webp")),
);
