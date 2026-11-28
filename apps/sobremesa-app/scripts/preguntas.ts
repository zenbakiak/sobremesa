// Builds the images of /preguntas-frecuentes (PRD-16, FAQContact.png) from docs/diseno/assets/FAQ/:
// - public/faq-hero.webp: the 11.4 MB hero photo (shown 835 px wide in the 1440 px frame), at 2×.
// - public/faq-mosaicos.webp: the 2.3 MB tile pattern, faded into the page's cream as the capture shows it (gray at
//   5 % over #f5f0e9), so the page only paints it, repeated. 2048 px wide: a tile is ~340 px, as in the capture.
// - public/faq-mesa.webp: the line drawing of the long table (608 × 736).
// They have to stay under the 250 KB budget for public/.
// Run from apps/sobremesa-app: `node scripts/preguntas.ts`
import { fileURLToPath } from "node:url";
import sharp, { type OutputInfo } from "sharp";

const src = (name: string) =>
  fileURLToPath(new URL(`../../../docs/diseno/assets/FAQ/${name}`, import.meta.url));
const out = (name: string) => fileURLToPath(new URL(`../public/${name}`, import.meta.url));

const report = (name: string, info: OutputInfo) =>
  console.log(`${out(name)}: ${info.width}×${info.height}, ${Math.round(info.size / 1024)} KB`);

report(
  "faq-hero.webp",
  await sharp(src("faqmain.jpg"))
    .resize({ width: 1670 })
    .webp({ quality: 70, effort: 6 })
    .toFile(out("faq-hero.webp")),
);

// The page's cream in the capture, and how much of the pattern shows through it.
const cream = [245, 240, 233];
const strength = 0.05;

// Gray, then mixed with the cream pixel by pixel (sharp's linear can't turn one band into three).
const gray = await sharp(src("Mosaicos.png"))
  .flatten({ background: "#ffffff" })
  .resize(2048)
  .grayscale()
  .raw()
  .toBuffer({ resolveWithObject: true });
const mixed = Buffer.alloc(gray.info.width * gray.info.height * 3);
for (let i = 0; i < gray.data.length; i++)
  for (let c = 0; c < 3; c++)
    mixed[i * 3 + c] = Math.round(gray.data[i] * strength + cream[c] * (1 - strength));
report(
  "faq-mosaicos.webp",
  await sharp(mixed, { raw: { width: gray.info.width, height: gray.info.height, channels: 3 } })
    .webp({ quality: 80, effort: 6 })
    .toFile(out("faq-mosaicos.webp")),
);

report(
  "faq-mesa.webp",
  await sharp(src("Vector.png")).webp({ quality: 85, effort: 6 }).toFile(out("faq-mesa.webp")),
);
