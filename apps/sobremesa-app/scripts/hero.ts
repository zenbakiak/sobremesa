// Builds public/inicio-hero.webp: the home hero photo (Figma 247:99755) from its 2 MB source in docs/diseno.
// next/image serves smaller variants from this file; it only has to stay under the 250 KB budget for public/.
// Run from apps/sobremesa-app: `node scripts/hero.ts`
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const src = fileURLToPath(new URL("../../../docs/diseno/assets/inicio/hero.png", import.meta.url));
const out = fileURLToPath(new URL("../public/inicio-hero.webp", import.meta.url));

const info = await sharp(src).webp({ quality: 82, effort: 6 }).toFile(out);

console.log(`${out}: ${info.width}×${info.height}, ${Math.round(info.size / 1024)} KB`);
