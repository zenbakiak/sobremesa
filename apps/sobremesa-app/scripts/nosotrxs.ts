// Builds the images of /nosotrxs (PRD-19, AboutUs.png) from docs/diseno/assets/Nosotros/:
// - public/nosotrxs-main.webp: the 11 MB main photo (928 px wide in the 1440 px frame), at 2×; the viewer shows it
//   up to 960 px wide.
// - public/nosotrxs-carrusel-1.webp, -2.webp: the carousel photos (783 px wide in the frame), at 2×. A new photo of the
//   carousel is one more line in `carousel` here and in features/nosotrxs/photos.ts.
// - public/nosotrxs-mosaicos.webp: the 1.5 MB tile pattern faded into the page's cream as the capture shows it (gray at
//   5 %), so the page only paints it, repeated. 1640 px wide: a tile is ~137 px in the capture, shown at 2×.
// They have to stay under the 250 KB budget for public/.
// Run from apps/sobremesa-app: `node scripts/nosotrxs.ts`
import { fileURLToPath } from "node:url";
import sharp, { type OutputInfo } from "sharp";

const src = (name: string) =>
  fileURLToPath(new URL(`../../../docs/diseno/assets/Nosotros/${name}`, import.meta.url));
const out = (name: string) => fileURLToPath(new URL(`../public/${name}`, import.meta.url));

const report = (name: string, info: OutputInfo) =>
  console.log(`${out(name)}: ${info.width}×${info.height}, ${Math.round(info.size / 1024)} KB`);

const photo = async (from: string, to: string, width: number) =>
  report(
    to,
    await sharp(src(from)).rotate().resize({ width }).webp({ quality: 72, effort: 6 }).toFile(out(to)),
  );

await photo("main.jpg", "nosotrxs-main.webp", 1856);
const carousel = [
  ["caropusel1.jpg", "nosotrxs-carrusel-1.webp"],
  ["carousel2.jpg", "nosotrxs-carrusel-2.webp"],
];
for (const [from, to] of carousel) await photo(from!, to!, 1566);

// The page's cream in the capture (#f5f1ea), and how much of the pattern shows through it.
const cream = [245, 241, 234];
const strength = 0.05;

// Gray, then mixed with the cream pixel by pixel (sharp's linear can't turn one band into three).
const gray = await sharp(src("Mosaicos.png"))
  .flatten({ background: "#ffffff" })
  .resize(1640)
  .grayscale()
  .raw()
  .toBuffer({ resolveWithObject: true });
const mixed = Buffer.alloc(gray.info.width * gray.info.height * 3);
for (let i = 0; i < gray.data.length; i++)
  for (let c = 0; c < 3; c++)
    mixed[i * 3 + c] = Math.round(gray.data[i]! * strength + cream[c]! * (1 - strength));
report(
  "nosotrxs-mosaicos.webp",
  await sharp(mixed, { raw: { width: gray.info.width, height: gray.info.height, channels: 3 } })
    .webp({ quality: 80, effort: 6 })
    .toFile(out("nosotrxs-mosaicos.webp")),
);
