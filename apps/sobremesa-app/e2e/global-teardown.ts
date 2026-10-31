import { adminPb, clean } from "./seed";

export default async function globalTeardown() {
  await clean(await adminPb());
}
