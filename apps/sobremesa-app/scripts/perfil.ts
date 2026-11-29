// Builds the band at the top of a profile (PRD-17, Profile-*.png) from docs/diseno/assets/Profile/header.png: the
// rosettes on grayish blue, laid at 36 % over the page's cream (#f5f0e9) as the capture shows them (its band is
// #c6d0d8 where the asset is #7298b9), so the page only paints it, repeated sideways.
// public/perfil-cabecera.webp keeps the asset's 1000 px: shown 500 px wide (a rosette every ~100 px of the 1440 px
// frame), so at 2×. It has to stay under the 250 KB budget for public/.
// Run from apps/sobremesa-app: `node scripts/perfil.ts`
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const src = fileURLToPath(new URL("../../../docs/diseno/assets/Profile/header.png", import.meta.url));
const out = fileURLToPath(new URL("../public/perfil-cabecera.webp", import.meta.url));

const cream = [245, 240, 233];
const strength = 0.36;

const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const mixed = Buffer.alloc(data.length);
for (let i = 0; i < data.length; i++)
  mixed[i] = Math.round(data[i] * strength + cream[i % 3] * (1 - strength));
const band = await sharp(mixed, { raw: { width: info.width, height: info.height, channels: 3 } })
  .webp({ quality: 80, effort: 6 })
  .toFile(out);
console.log(`perfil-cabecera.webp: ${band.width}×${band.height}, ${Math.round(band.size / 1024)} KB`);
