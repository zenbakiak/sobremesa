import { readFile } from "node:fs/promises";
import type PocketBase from "pocketbase";
import sharp from "sharp";
import { speechHash, speechSections, type SpeechRecipe } from "@sobremesa/shared";
import { adminPb, clean, seed } from "./seed";

/** The id of a seeded term named "taxonomía:valor". */
async function termId(pb: PocketBase, ref: string) {
  const [taxonomy, key] = ref.split(":");
  const term = await pb
    .collection("terms")
    .getFirstListItem(pb.filter("key = {:key} && taxonomy.key = {:taxonomy}", { key, taxonomy }));
  return term.id;
}

async function ingredientId(pb: PocketBase, key: string) {
  return (await pb.collection("ingredients").getFirstListItem(pb.filter("key = {:key}", { key }))).id;
}

const photo = async (name: string, type: string) =>
  new File([await readFile(new URL(`../public/${name}`, import.meta.url))], name, { type });

/** A design asset of docs/diseno/assets/Home made smaller as the browser would (PRD-13): 2000 px WebP, ≤ 2 MB. */
async function designPhoto(name: string) {
  const src = new URL(`../../../docs/diseno/assets/Home/${name}`, import.meta.url);
  const webp = await sharp(await readFile(src))
    .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();
  return new File([new Uint8Array(webp)], name.replace(/\.\w+$/, ".webp"), { type: "image/webp" });
}

/** A plain-color photo (PNG), for the server to pick its color from. */
async function colorPhoto(name: string, { r, g, b }: { r: number; g: number; b: number }) {
  const png = await sharp({ create: { width: 600, height: 400, channels: 3, background: { r, g, b } } })
    .png()
    .toBuffer();
  return new File([new Uint8Array(png)], name, { type: "image/png" });
}

/** The worker's audio for some sections of the complete recipe (voz.spec.ts): each hash made from the current text,
 *  with the voice and parameters stored in the row, as the worker does. The other sections get none, so their ▶ must
 *  not show. */
async function seedSpeech(pb: PocketBase, recipe: SpeechRecipe & { id: string }) {
  const sections = speechSections(recipe);
  const mp3 = await readFile(new URL("./silencio.mp3", import.meta.url)); // 50 ms of silence
  for (const key of seed.speech.sections) {
    const s = sections.find((x) => x.key === key);
    if (!s) throw new Error(`e2e: la receta completa no tiene la sección ${key}`);
    const form = new FormData();
    form.set("recipe", recipe.id);
    form.set("section", key);
    form.set("voice", seed.speech.voice);
    form.set("hash", await speechHash(s.sentences, seed.speech.voice, seed.speech.params));
    form.set("params", JSON.stringify(seed.speech.params));
    form.set("duration_ms", "30");
    form.set("audio", new File([mp3], `${key.replace(/\W/g, "")}.mp3`, { type: "audio/mpeg" }));
    await pb.collection("speech_audio").create(form);
  }
}

/** The recipe with a story (PRD-18): its text, family and manuscript photos, and 3 extra photos as its `media`. */
async function seedStory(pb: PocketBase, author: string) {
  const { story } = seed;
  const form = new FormData();
  for (const [k, v] of Object.entries({ slug: story.slug, title: story.title, status: "published", author }))
    form.append(k, v);
  form.append("sharer_story", story.sharerStory);
  form.append("family_photo", await colorPhoto("familia.png", { r: 200, g: 150, b: 90 }));
  form.append("manuscript_photo", await colorPhoto("libreta.png", { r: 230, g: 220, b: 190 }));
  const recipe = await pb.collection("recipes").create(form);
  for (const sort of [0, 1, 2]) {
    const media = new FormData();
    media.append("recipe", recipe.id);
    media.append("sort", String(sort));
    media.append("file", await colorPhoto(`extra-${sort}.png`, { r: 90, g: 120 + sort * 40, b: 160 }));
    await pb.collection("media").create(media);
  }
}

/** The recipe that runs past a letter page (imprimir.spec.ts), with a Markdown photo in its story and steps. */
async function seedLong(pb: PocketBase, author: string) {
  const { long } = seed;
  const photo = `![${long.photoAlt}](/talavera-mesa.png)`;
  const step = (n: number) =>
    `${n}. Calienta la manteca en una cazuela de barro amplia y agrega poco a poco lo del grupo, moviendo con ` +
    `una cuchara de madera sin dejar de raspar el fondo, hasta que suelte su aroma y tome un color dorado parejo.`;
  await pb.collection("recipes").create({
    slug: long.slug,
    title: long.title,
    status: "published",
    author,
    servings: 12,
    story: `Mi abuela la hacía los domingos.\n\n${photo}`,
    instructions: [step(1), `2. Sirve así:\n\n   ${photo}`, ...[3, 4, 5, 6, 7, 8].map(step)].join("\n"),
    ingredient_lines: JSON.stringify(
      long.groups.flatMap((group, g) =>
        Array.from({ length: long.perGroup }, (_, i) => ({
          group,
          text: `${(i + 1) * 25} g de algo ING${g}-${i}`,
        })),
      ),
    ),
  });
}

/** Creates the records of the home, recipe and search flows: published, draft and in-review recipes, a complete
 *  recipe (light red cover, memory, audio) with a memory note about it, a recipe of another region, three more
 *  for its related row, a long one to print, a published memory and a hero slide. The newest published recipe and
 *  memory are the home's. */
export default async function globalSetup() {
  const pb = await adminPb();
  await clean(pb);
  // The tests sign in as the admin account of `make setup`, so the seeded recipes are its.
  const author = await pb
    .collection("users")
    .getFirstListItem(pb.filter("email = {:e}", { e: "admin@sobremesa.local" }))
    .catch((cause: unknown) => {
      throw new Error("e2e: falta el usuario admin@sobremesa.local; corre `make setup` para crearlo.", {
        cause,
      });
    });

  const now = new Date().toISOString();
  const { full } = seed;
  const form = new FormData();
  const fields = {
    slug: full.slug,
    title: full.title,
    status: "published",
    author: author.id,
    summary: "Una receta de prueba con todos sus datos.",
    story: "Mi **abuela** la hacía los viernes de Cuaresma.",
    instructions: `1. ${full.step}\n2. ${full.timedStep}\n3. ${full.lastStep}`,
    source: "Doña Lupe, Linares, 1960",
    memory: full.memory,
    prep_minutes: 20,
    cook_minutes: 30,
    servings: 4,
    difficulty: "easy",
    ingredient_lines: JSON.stringify([
      {
        group: "Masa",
        quantity: 500,
        unit: "g",
        ingredient: await ingredientId(pb, "harina_de_trigo"),
        text: full.ingredient,
      },
      {
        group: "Masa",
        quantity: 2,
        unit: "pieza",
        ingredient: await ingredientId(pb, "huevo"),
        text: "2 huevos",
      },
      { group: "Relleno", quantity: 1, unit: "pizca", text: full.unknownIngredient },
    ]),
  };
  for (const [k, v] of Object.entries(fields)) form.append(k, String(v));
  for (const ref of full.terms) form.append("terms", await termId(pb, ref));
  form.append("cover", await colorPhoto("portada.png", full.coverColor));
  form.append("gallery", await photo("talavera-mesa.png", "image/png"));
  const recipe = await pb.collection("recipes").create(form);
  await seedSpeech(pb, recipe as unknown as SpeechRecipe & { id: string });
  await pb.collection("notes").create({
    ...seed.fullMemory,
    recipe: recipe.id,
    kind: "memory",
    status: "published",
    published_at: now,
    author: author.id,
  });

  const { otherRegion } = seed;
  await pb.collection("recipes").create({
    slug: otherRegion.slug,
    title: otherRegion.title,
    status: "published",
    author: author.id,
    terms: await Promise.all(otherRegion.terms.map((ref) => termId(pb, ref))),
  });

  await pb.collection("recipes").create({ ...seed.draft, status: "draft", author: author.id });
  // Entering review asks for everything the stepper asks for (server/recipes.go, recipeMissing), even here.
  for (const sent of [seed.review, seed.moderation]) {
    const review = new FormData();
    const reviewFields = {
      ...sent,
      status: "in_review",
      author: author.id,
      servings: 2,
      ingredients_text: "500 g de harina de trigo",
      instructions: "Amasar y hornear.",
      own_recipe: true,
      sharer_story: seed.longText,
      memory: seed.longText,
    };
    for (const [k, v] of Object.entries(reviewFields)) review.append(k, String(v));
    review.append("terms", await termId(pb, seed.full.terms[0]));
    review.append("cover", await photo("inicio-hero.webp", "image/webp"));
    await pb.collection("recipes").create(review);
  }
  for (const related of seed.related) {
    const card = new FormData();
    for (const [k, v] of Object.entries({ ...related, status: "published", author: author.id }))
      card.append(k, v);
    card.append("cover", await photo("inicio-hero.webp", "image/webp"));
    await pb.collection("recipes").create(card);
  }
  await seedStory(pb, author.id);
  await seedLong(pb, author.id);
  await pb.collection("recipes").create({ ...seed.recipe, status: "published", author: author.id });
  const slide = new FormData();
  slide.set("content", `> ${seed.heroSlide.quote}\n\n— ${seed.heroSlide.signature}`);
  slide.set("preset", "fade");
  slide.set("order", "-1000"); // before any slide made by hand in development
  slide.set("author", author.id); // a superuser's request keeps the author it sends
  slide.set("background_image", await designPhoto("Slide1.png"));
  await pb.collection("hero_slides").create(slide);
  await pb.collection("notes").create({
    ...seed.memory,
    kind: "memory",
    status: "published",
    published_at: new Date().toISOString(),
    author: author.id,
  });
}
