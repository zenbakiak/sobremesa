// Seed data for the e2e flows: records prefixed "e2e-", created by a PocketBase superuser before the run and
// deleted after it. Credentials come from the environment or the repo's .env (PB_SUPERUSER_EMAIL/PASSWORD).
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import PocketBase from "pocketbase";

export const PB_URL = process.env.NEXT_PUBLIC_PB_URL ?? "http://127.0.0.1:8090";
const rootEnv = fileURLToPath(new URL("../../../.env", import.meta.url));

export const seed = {
  recipe: { slug: "e2e-receta-portada", title: "e2e Receta de portada" },
  draft: { slug: "e2e-receta-borrador", title: "e2e Receta en borrador" },
  review: { slug: "e2e-receta-en-revision", title: "e2e Receta en revisión" },
  /** In review too, for the moderation flow (moderacion.spec.ts), which publishes it. */
  moderation: { slug: "e2e-receta-para-moderar", title: "e2e Receta para moderar" },
  memory: { slug: "e2e-memoria-portada", title: "e2e Memoria de portada" },
  /** A hero slide of the home (PRD-14), first in order; its photo is docs/diseno/assets/Home/Slide1.png made smaller. */
  heroSlide: {
    quote: "“e2e La pérdida de un platillo deja el mundo un poquito más oscuro”",
    signature: "e2e Firma",
  },
  // A recipe with everything its page shows, classified with two terms of the seeded taxonomy
  // (server/migrations/seed_taxonomy.json and the states of 7_region_states.go), and a memory about it.
  full: {
    slug: "e2e-receta-completa",
    title: "e2e Receta completa",
    terms: ["region:nuevo_leon", "season:cuaresma_mx"],
    termName: "Nuevo León",
    ingredient: "500 g de harina de trigo",
    unknownIngredient: "1 pizca de polvo de estrellas",
    step: "Amasar la harina con los huevos.",
    /** With a time, for the "Avísame…" timer (voz.spec.ts); the step after it is what the timer says next. */
    timedStep: "Hornear 30 minutos.",
    lastStep: "Dejar enfriar sobre una rejilla.",
    /** Public since PRD-10: the back of the recipe postcard. */
    memory:
      "En la casa de la abuela, el domingo empezaba en la cocina con el borbolleo lento del arroz. " +
      "Decía ella que el secreto no estaba en la canela sino en la paciencia. ".repeat(8),
    /** The postcard's front writes the region; the seeded taxonomy has states only (no municipality). */
    region: "Nuevo León",
    /** A light red cover, so the server's color (PRD-10) comes out reddish and darkened. */
    coverColor: { r: 240, g: 128, b: 128 },
  },
  /** More published recipes (no terms, so the filters of /buscar don't see them): with the others, the related row
   *  of `full` has enough cards to scroll sideways at 1440 px. */
  related: [1, 2, 3].map((n) => ({
    slug: `e2e-receta-relacionada-${n}`,
    title: `e2e Receta relacionada ${n}`,
  })),
  /** Pre-generated voice of `full` (global-setup.ts): Ingredientes, Preparación, Paso 1 and the notice of Paso 2 have
   *  their MP3, the rest none. */
  speech: {
    voice: "es_MX-claude-high",
    params: { sentence_silence: 0.35 },
    sections: ["ingredients", "preparation", "step:1", "notice:2"],
    missing: "Paso 3",
  },
  /** The story of who shared it (PRD-18): text, family and manuscript photos and 3 extra ones (5 in all), and no
   *  memories (no link to its album). */
  story: {
    slug: "e2e-receta-semblanza",
    title: "e2e Receta con semblanza",
    sharerStory:
      "Carmelita tenía un carácter firme y una risa que apuraba el hervor de la sopa.\nCocinaba para todos.",
  },
  /** A recipe too long for one letter page (imprimir.spec.ts): 3 groups of 24 ingredients, the second crossing to
   *  page 2, each line ending in its own mark ("ING<group>-<n>"); long steps; a Markdown photo in story and a step. */
  long: {
    slug: "e2e-receta-larga",
    title: "e2e Receta larga",
    groups: ["Masa", "Relleno", "Salsa"],
    perGroup: 24,
    photoAlt: "e2e foto en Markdown",
  },
  /** Fills the fields that ask for 100 to 1000 characters to send a recipe to review. */
  longText: "Una historia de prueba para las pruebas de punta a punta. ".repeat(3),
  fullMemory: { slug: "e2e-memoria-de-receta", title: "e2e Memoria de la receta completa" },
  // Same season as `full`, another region: tells apart OR within a taxonomy from AND between taxonomies (/buscar).
  otherRegion: {
    slug: "e2e-receta-otra-region",
    title: "e2e Receta de otra región",
    terms: ["region:coahuila", "season:cuaresma_mx"],
  },
};

export async function adminPb() {
  if (existsSync(rootEnv)) process.loadEnvFile(rootEnv); // never overrides variables already set
  const email = process.env.PB_SUPERUSER_EMAIL;
  const password = process.env.PB_SUPERUSER_PASSWORD;
  if (!email || !password) {
    throw new Error(
      "e2e: faltan PB_SUPERUSER_EMAIL y PB_SUPERUSER_PASSWORD (en el entorno o en el .env de la raíz).",
    );
  }
  const pb = new PocketBase(PB_URL);
  try {
    await pb.health.check();
  } catch (err) {
    throw new Error(
      `e2e: PocketBase no responde en ${PB_URL}. Levántalo con \`make dev-server\` y vuelve a correr.`,
      {
        cause: err,
      },
    );
  }
  await pb.collection("_superusers").authWithPassword(email, password);
  return pb;
}

/** Deletes every seeded record (slug starts with "e2e-"), including leftovers of an interrupted run. Recipes written
 *  through the stepper have no slug while they are drafts: those go by their title ("e2e …"); hero slides, which
 *  have neither, by their content, and questions (preguntas.spec.ts) by their question. */
export async function clean(pb: PocketBase) {
  for (const name of ["notes", "recipes"]) {
    const filter = name === "recipes" ? 'slug ~ "e2e-%" || title ~ "e2e %"' : 'slug ~ "e2e-%"';
    const items = await pb.collection(name).getFullList({ filter, fields: "id" });
    await Promise.all(items.map((r) => pb.collection(name).delete(r.id)));
  }
  const slides = await pb.collection("hero_slides").getFullList({ filter: 'content ~ "e2e"', fields: "id" });
  await Promise.all(slides.map((r) => pb.collection("hero_slides").delete(r.id)));
  const faqs = await pb.collection("faqs").getFullList({ filter: 'question ~ "e2e"', fields: "id" });
  await Promise.all(faqs.map((r) => pb.collection("faqs").delete(r.id)));
}
