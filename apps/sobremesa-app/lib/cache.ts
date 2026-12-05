// The cache layer of the pages (PRD-22): the tags of 'use cache' reads, their lifetime, and which pages Cloudflare may
// keep. The tags are the ones server/ writes to Valkey (`sm:tag:<tag>`) and purges at Cloudflare when a record is
// saved, so a save reaches both caches without calling Next. Tested in cache.test.ts.

/** Tags of the cached reads and of the `Cache-Tag` header. Same names as the hooks of server/. */
export const tags = {
  recipes: "recipes",
  recipe: (id: string) => `recipe:${id}`,
  notes: "notes",
  media: "media",
  profile: (id: string) => `profile:${id}`,
  taxonomy: "taxonomy",
  faq: "faq",
  slides: "slides",
  legal: "legal",
};

/** `cacheLife` of every public read: 10 min as a fallback, since a save invalidates its tags right away. */
export const publicLife = { stale: 30, revalidate: 600, expire: 600 };

/** `profile:<id>` of the authors of `items` (expanded or not), so renaming a person refreshes the lists that show it. */
export const authorTags = (items: { author?: string }[]) => [
  ...new Set(items.flatMap((r) => (r.author ? [tags.profile(r.author)] : []))),
];

/** The id of a PocketBase record. */
const RECORD_ID = /^[a-z0-9]{15}$/;

const PUBLIC = "public, max-age=0, s-maxage=600, stale-while-revalidate=60";
const PRIVATE = "private, no-store";

/** Public pages, with the tags that purge them. Their server HTML is anonymous (the session lives in the browser,
 *  lib/session.ts), so the edge can serve the same copy to everyone. A recipe page is found by slug, so it carries
 *  `recipes` (which every recipe save purges) instead of `recipe:<id>`. */
const publicPages: [RegExp, (m: RegExpMatchArray) => string[]][] = [
  [/^\/$/, () => [tags.recipes, tags.slides, tags.taxonomy, tags.notes]],
  [/^\/recetas$/, () => [tags.recipes, tags.taxonomy]],
  [/^\/recetas\/[^/]+$/, () => [tags.recipes, tags.taxonomy, tags.notes, tags.media]],
  [/^\/recetas\/[^/]+\/memorias$/, () => [tags.recipes, tags.notes, tags.media]],
  [/^\/memorias(\/[^/]+)?$/, () => [tags.notes, tags.media]],
  [
    /^\/perfil\/([^/]+)(\/(mis-recetas|memorias|favoritos))?$/,
    // Only a PocketBase id goes into the header, never decoded: anything else (a bad escape, a comma, a CR/LF)
    // can't name a person, and the page answers 404 on its own.
    (m) => [...(RECORD_ID.test(m[1]) ? [tags.profile(m[1])] : []), tags.recipes, tags.notes, tags.media],
  ],
  [/^\/preguntas-frecuentes$/, () => [tags.faq]],
  [/^\/grafo$/, () => [tags.recipes, tags.taxonomy, tags.notes]],
  [/^\/buscar$/, () => [tags.recipes, tags.taxonomy]],
  [/^\/nosotrxs$/, () => []],
  [/^\/(aviso-de-privacidad|terminos-y-condiciones)$/, () => [tags.legal]],
];

/** What the environment turns on: `ENABLE_CACHE=true` the cache, and the edge only when server/ can also purge it
 *  (`CLOUDFLARE_ZONE_ID` set; the app never gets the token). */
export function cacheMode(env: Record<string, string | undefined>) {
  const cache = env.ENABLE_CACHE === "true";
  return { cache, edge: cache && !!env.CLOUDFLARE_ZONE_ID?.trim() };
}

/** A read of a public page. With the edge on (cacheMode), an error is thrown: a 5xx, which neither Next, Valkey nor
 *  Cloudflare keeps, rather than a page without its data kept 10 minutes. Otherwise it degrades as before PRD-22:
 *  logged (`log`, then the error) and `fallback`, so the page still renders. `read` is the 'use cache' function, so in
 *  either mode the error itself is never kept. */
export async function publicRead<T>(read: () => Promise<T>, fallback: T, ...log: unknown[]): Promise<T> {
  try {
    return await read();
  } catch (err) {
    if (cacheMode(process.env).edge) throw err;
    console.error(...log, err);
    return fallback;
  }
}

/** Response headers of a page. With the edge on, a public page may be kept 10 min at Cloudflare (never in the
 *  browser) and is purged by its tags. With the cache on but no zone to purge, nothing Cloudflare would keep: Next's
 *  own headers (its data still comes from Valkey). With the cache on, anything else (account, platform, sign-in,
 *  links with tokens) is `private, no-store`. With the cache off, none: Next's own headers, as before PRD-22.
 *  It can't tell a 200 from Next's 307 for a bad `_rsc` (that check runs after the proxy, which only sees the
 *  request), so the edge must skip requests with an `rsc` header (a Cloudflare Cache Rule, docs/despliegue.md). */
export function pageCacheHeaders(
  pathname: string,
  method: string,
  mode: { cache: boolean; edge: boolean },
): Record<string, string> {
  if (!mode.cache) return {};
  if (method === "GET" || method === "HEAD") {
    for (const [pattern, pageTags] of publicPages) {
      const m = pathname.match(pattern);
      if (!m) continue;
      if (!mode.edge) return {};
      const list = pageTags(m);
      return list.length
        ? { "Cache-Control": PUBLIC, "Cache-Tag": list.join(",") }
        : { "Cache-Control": PUBLIC };
    }
  }
  return { "Cache-Control": PRIVATE };
}

/** Statuses the edge may keep a public page with: the page itself, a real "not found" (purged when the record gets
 *  published) and a 304 that confirms a kept copy. */
const EDGE_STATUSES = new Set([200, 304, 404]);

/** The Cache-Control a response must leave with, or null to keep its own. An RSC payload (`text/x-component`) is never
 *  public either: Cloudflare ignores `Vary: rsc` and would serve it as the page's HTML. pageCacheHeaders runs in the proxy, before
 *  the status is known, and Next never replaces a Cache-Control already set: a public page that ends in a 5xx (PocketBase
 *  down) or in Next's 307 for a bad `_rsc` would leave public for 10 minutes. Those become private here. */
export function edgeCacheControl(status: number, cacheControl: unknown, contentType: unknown): string | null {
  if (cacheControl !== PUBLIC) return null;
  const rsc = typeof contentType === "string" && contentType.startsWith("text/x-component");
  return rsc || !EDGE_STATUSES.has(status) ? PRIVATE : null;
}
