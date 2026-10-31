// Builds public/cenefa.webp: the talavera strip under the header (Figma 247:92284), one image at 2× instead of
// 50 source SVGs of ~300 KB each. Order and sizes from docs/diseno/contexto/247-92284-cenefa.md.
// Run from apps/sobremesa-app: `node scripts/cenefa.ts`
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const src = new URL("../../../docs/diseno/assets/cenefa/", import.meta.url);
const out = fileURLToPath(new URL("../public/cenefa.webp", import.meta.url));

// Composite tiles in Figma ([g147], [g148], [g240], [g142]) use their top layer; at 41 px the difference is invisible.
const order = [
  ...["g113", "g122", "g123", "g124", "g125", "g118", "g166", "g167", "g168", "g169", "g131", "g170", "g171"],
  ...["g172", "g173", "g128", "g174", "g175", "g139", "g176", "g141", "g126", "g127", "g129", "g130", "g146"],
  ...["g132", "g133", "g134", "g136", "g143", "g137", "g138", "g140", "g142", "g156", "g144", "g145", "g147"],
  ...["g148", "g153", "g149", "g150", "g151", "g152", "g158", "g154", "g155", "g157"],
];

const scale = 2;
const tileW = Math.round(36.048 * scale);
const tileH = Math.round(41.159 * scale);
const gap = Math.round(1.438 * scale);
// The strip repeats with background-repeat: each tile carries its trailing gap so the seam keeps the rhythm.
const step = tileW + gap;

const tiles = await Promise.all(
  order.map(async (name, i) => ({
    // Tiles are mirrored vertically in the design (-scale-y-100).
    input: await sharp(fileURLToPath(new URL(`${name}.svg`, src)), { density: 72 * scale })
      .resize(tileW, tileH, { fit: "fill" })
      .flip()
      .png()
      .toBuffer(),
    left: i * step,
    top: 0,
  })),
);

const info = await sharp({
  create: {
    width: order.length * step,
    height: tileH,
    channels: 4,
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  },
})
  .composite(tiles)
  .webp({ quality: 82, effort: 6 })
  .toFile(out);

console.log(`${out}: ${info.width}×${info.height}, ${Math.round(info.size / 1024)} KB`);
