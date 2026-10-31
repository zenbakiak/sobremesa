// Seed data for the e2e flows: records prefixed "e2e-", created by a PocketBase superuser before the run and
// deleted after it. Credentials come from the environment or the repo's .env (PB_SUPERUSER_EMAIL/PASSWORD).
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import PocketBase from "pocketbase";

const PB_URL = process.env.NEXT_PUBLIC_PB_URL ?? "http://127.0.0.1:8090";
const rootEnv = fileURLToPath(new URL("../../../.env", import.meta.url));

export const seed = {
  recipe: { slug: "e2e-receta-portada", title: "e2e Receta de portada" },
  draft: { slug: "e2e-receta-borrador", title: "e2e Receta en borrador" },
  memory: { slug: "e2e-memoria-portada", title: "e2e Memoria de portada" },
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

/** Deletes every seeded record (slug starts with "e2e-"), including leftovers of an interrupted run. */
export async function clean(pb: PocketBase) {
  for (const name of ["notes", "recipes"]) {
    const items = await pb.collection(name).getFullList({ filter: 'slug ~ "e2e-%"', fields: "id" });
    await Promise.all(items.map((r) => pb.collection(name).delete(r.id)));
  }
}
