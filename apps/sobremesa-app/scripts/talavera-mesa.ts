// Builds public/talavera-mesa.png: the table illustration at the bottom of the footer (Figma 337:5843), rasterized
// from the 690 KB source SVG. A 4-color palette PNG beats WebP here: the drawing is one ink plus its antialiasing.
// Run from apps/sobremesa-app: `node scripts/talavera-mesa.ts`
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const src = fileURLToPath(new URL("../../../docs/diseno/assets/footer/talavera-mesa.svg", import.meta.url));
const out = fileURLToPath(new URL("../public/talavera-mesa.png", import.meta.url));

const scale = 2;
const width = Math.round(1441.08 * scale);
const height = Math.round(508.69 * scale);
// In the 556 px tall footer the drawing starts at 41.29% and overflows the bottom by 32.78%: only its upper
// 326 px are ever seen, so the rest is cropped away.
const visible = Math.round(((556 * (1 - 0.4129)) / 508.69) * height);

const info = await sharp(src, { density: 72 * scale })
  .resize(width, height, { fit: "fill" })
  // Rotated 180° and mirrored in X in the design: a vertical flip.
  .flip()
  .extract({ left: 0, top: 0, width, height: visible })
  .png({ palette: true, colors: 4, compressionLevel: 9 })
  .toFile(out);

console.log(`${out}: ${info.width}×${info.height}, ${Math.round(info.size / 1024)} KB`);
