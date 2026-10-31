import { adminPb, clean, seed } from "./seed";

/** Creates a published recipe, a draft recipe and a published memory for the home page flows. */
export default async function globalSetup() {
  const pb = await adminPb();
  await clean(pb);
  const author = await pb
    .collection("users")
    .getList(1, 1, { sort: "created" })
    .then((res) => res.items[0]);
  if (!author)
    throw new Error("e2e: no hay usuarios en PocketBase; corre `make setup` para crear la cuenta admin.");

  const now = new Date().toISOString();
  await pb.collection("recipes").create({ ...seed.recipe, status: "published", author: author.id });
  await pb.collection("recipes").create({ ...seed.draft, status: "draft", author: author.id });
  await pb
    .collection("notes")
    .create({ ...seed.memory, kind: "memory", status: "published", published_at: now, author: author.id });
}
