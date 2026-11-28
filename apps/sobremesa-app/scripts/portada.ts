// Builds the home v2 images (PRD-14) from their sources in docs/diseno/assets/Home: the tile background of the quote
// section (3.3 MB PNG → WebP), the table illustration, the logo and its white version for the hero slides (same
// transparency, every visible pixel white). They have to stay under the 250 KB budget for public/.
// Run from apps/sobremesa-app: `node scripts/portada.ts`
import { copyFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp, { type OutputInfo } from "sharp";

const src = (name: string) =>
  fileURLToPath(new URL(`../../../docs/diseno/assets/Home/${name}`, import.meta.url));
const out = (name: string) => fileURLToPath(new URL(`../public/${name}`, import.meta.url));

const report = (name: string, info: OutputInfo) =>
  console.log(`${out(name)}: ${info.width}×${info.height}, ${Math.round(info.size / 1024)} KB`);

report(
  "inicio-mosaicos.webp",
  await sharp(src("mosaicos.png"))
    .resize({ width: 1600 })
    .webp({ quality: 60, effort: 6 })
    .toFile(out("inicio-mosaicos.webp")),
);
report(
  "inicio-mesa.webp",
  await sharp(src("Vector.png")).webp({ quality: 85, effort: 6 }).toFile(out("inicio-mesa.webp")),
);

await copyFile(src("sobremesa-logo.png"), out("sobremesa-logo.png"));
const logo = sharp(src("sobremesa-logo.png")).ensureAlpha();
const { width, height } = await logo.metadata();
const alpha = await logo.extractChannel(3).toBuffer();
report(
  "sobremesa-logo-blanco.png",
  await sharp({ create: { width, height, channels: 3, background: "#ffffff" } })
    .joinChannel(alpha)
    .png({ compressionLevel: 9 })
    .toFile(out("sobremesa-logo-blanco.png")),
);
