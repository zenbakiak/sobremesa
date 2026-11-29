// Stats targets, the anonymous visitor id and media types (pure; tested in stats.test.ts).
// The network calls live in components/Stats.tsx.

type WithId = { id: string };

/** Targets as the server names them (server/stats.go). A gallery photo is its recipe plus the file name. */
export const recipeTarget = (r: WithId, photo?: string) => `recipes/${r.id}${photo ? `/${photo}` : ""}`;
export const noteTarget = (n: WithId) => `notes/${n.id}`;
export const mediaTarget = (m: WithId) => `media/${m.id}`;

const VISITOR_KEY = "sobremesa.visitor";

/** 32 random hex characters. Not crypto.randomUUID(): browsers only have it on HTTPS or localhost, so it breaks the
 *  dev server opened by another name (e.g. http://my-host:3000 over a VPN); getRandomValues works everywhere. */
export function randomId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Random id kept in localStorage so anonymous hearts can be undone and views count once a day. */
export function visitorId(store: Pick<Storage, "getItem" | "setItem">, random = randomId) {
  let id = store.getItem(VISITOR_KEY);
  if (!id || !/^[\w-]{16,64}$/.test(id)) {
    id = random();
    store.setItem(VISITOR_KEY, id);
  }
  return id;
}

export type MediaType = "image" | "audio" | "video" | "pdf" | "file";

/** What to render for an uploaded file, from its extension (PocketBase keeps it). */
export function mediaType(file: string): MediaType {
  const ext = file.split(".").pop()?.toLowerCase() ?? "";
  if (["jpg", "jpeg", "png", "webp", "gif"].includes(ext)) return "image";
  if (["mp3", "m4a", "ogg", "oga", "wav"].includes(ext)) return "audio";
  if (["mp4", "webm", "mov"].includes(ext)) return "video";
  return ext === "pdf" ? "pdf" : "file";
}
