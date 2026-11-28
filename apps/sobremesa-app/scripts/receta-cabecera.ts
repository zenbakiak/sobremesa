// Builds the two images of the recipe form header (PRD-15, CrearReceta.png) from docs/diseno/assets/RecipeForm/:
// - public/receta-mosaicos.webp: the 3.3 MB tile pattern, faded into the header's cream as the capture shows it (gray
//   at 15 % over #f7f2e1), so the page only paints it. 6 × 4 tiles at 2× of the 1440 px frame (a tile is 240 px).
// - public/receta-utensilios.png: the line drawing of utensils (765 × 158, one ink), as a palette PNG.
// Run from apps/sobremesa-app: `node scripts/receta-cabecera.ts`
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const src = new URL("../../../docs/diseno/assets/RecipeForm/", import.meta.url);
const out = (name: string) => fileURLToPath(new URL(`../public/${name}`, import.meta.url));

// The header's cream in the capture, and how much of the pattern shows through it.
const cream = [247, 242, 225];
const strength = 0.2;

// Gray, then mixed with the cream pixel by pixel (sharp's linear can't turn one band into three).
const gray = await sharp(fileURLToPath(new URL("mosaicos.png", src)))
  .flatten({ background: "#ffffff" })
  .resize(2880)
  .grayscale()
  .raw()
  .toBuffer({ resolveWithObject: true });
const mixed = Buffer.alloc(gray.info.width * gray.info.height * 3);
for (let i = 0; i < gray.data.length; i++)
  for (let c = 0; c < 3; c++)
    mixed[i * 3 + c] = Math.round(gray.data[i] * strength + cream[c] * (1 - strength));
const mosaicos = await sharp(mixed, {
  raw: { width: gray.info.width, height: gray.info.height, channels: 3 },
})
  .webp({ quality: 80, effort: 6 })
  .toFile(out("receta-mosaicos.webp"));
console.log(
  `receta-mosaicos.webp: ${mosaicos.width}×${mosaicos.height}, ${Math.round(mosaicos.size / 1024)} KB`,
);

const utensilios = await sharp(fileURLToPath(new URL("Vector.png", src)))
  .png({ palette: true, colors: 16, compressionLevel: 9 })
  .toFile(out("receta-utensilios.png"));
console.log(
  `receta-utensilios.png: ${utensilios.width}×${utensilios.height}, ${Math.round(utensilios.size / 1024)} KB`,
);
