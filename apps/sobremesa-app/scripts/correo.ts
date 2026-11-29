// Builds public/correo/: the images of the mails (PRD-20) as PNG/JPG, since Outlook shows no WebP. The server links
// them by absolute URL (PUBLIC_APP_URL/correo/<name>, server/mail/mail.go) and each layout shows them at the sizes
// below (server/mail/templates/layout_*.html); every one is at 2× for sharp screens.
// - cenefa.png: the talavera strip, already cut to the 600 × 14 the mail shows (mail clients ignore object-fit).
// - inicio-mesa.png: the table that closes Cenefa, shown 360 px wide.
// - perfil-cabecera.jpg: the rosettes of the profile band (docs/diseno/assets/Profile/header.png, before the web fades
//   them over cream) multiplied over the Mosaico header's cobalt (#1e4282), since mail clients don't blend a
//   background-image with its color.
// - semblanza-mosaico.png: the tile under Carta's letter.
// - sobremesa-logo.png, sobremesa-logo-blanco.png: the logos, as they are.
// Run from apps/sobremesa-app: `node scripts/correo.ts`
import { copyFile, mkdir, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const pub = (name: string) => fileURLToPath(new URL(`../public/${name}`, import.meta.url));
await mkdir(pub("correo"), { recursive: true });

const report = (name: string, info: { width: number; height: number; size: number }) =>
  console.log(`correo/${name}: ${info.width}×${info.height}, ${Math.round(info.size / 1024)} KB`);

// The strip at 28 px tall (14 at 2×), cut to its first 1200 px from the left, as the web shows it.
const strip = await sharp(pub("cenefa.webp")).resize({ height: 28 }).toBuffer();
report(
  "cenefa.png",
  await sharp(strip)
    .extract({ left: 0, top: 0, width: 1200, height: 28 })
    .png({ palette: true, quality: 90, effort: 10 })
    .toFile(pub("correo/cenefa.png")),
);

report(
  "inicio-mesa.png",
  await sharp(pub("inicio-mesa.webp"))
    .resize({ width: 720 })
    .png({ palette: true, quality: 85, effort: 10 })
    .toFile(pub("correo/inicio-mesa.png")),
);

// Multiply: each channel of the rosettes times the cobalt's, over 255.
const cobalt = [0x1e, 0x42, 0x82];
const rosettes = fileURLToPath(new URL("../../../docs/diseno/assets/Profile/header.png", import.meta.url));
const { data, info } = await sharp(rosettes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const tinted = Buffer.alloc(data.length);
for (let i = 0; i < data.length; i++) tinted[i] = Math.round((data[i] * cobalt[i % 3]) / 255);
report(
  "perfil-cabecera.jpg",
  await sharp(tinted, { raw: { width: info.width, height: info.height, channels: 3 } })
    .resize({ width: 1200 })
    .jpeg({ quality: 78, mozjpeg: true })
    .toFile(pub("correo/perfil-cabecera.jpg")),
);

report(
  "semblanza-mosaico.png",
  await sharp(pub("semblanza-mosaico.webp"))
    .png({ palette: true, quality: 80, effort: 10 })
    .toFile(pub("correo/semblanza-mosaico.png")),
);

for (const logo of ["sobremesa-logo.png", "sobremesa-logo-blanco.png"]) {
  await copyFile(pub(logo), pub(`correo/${logo}`));
  console.log(`correo/${logo}: copiado, ${Math.round((await stat(pub(logo))).size / 1024)} KB`);
}
