// Test helper (submit.test.ts, PasteForm.test.tsx): a fake PocketBase for "Pegar en el álbum". jsdom's File can't
// cross undici's FormData into MSW (see features/cuenta/queries.test.ts), so the SDK's fetch is replaced instead.

import { pb } from "@/lib/pb";

/** Every call in order ("POST notes draft", "POST media a.webp sort=0 alt=…", "PATCH notes n1 in_review"…), and the
 *  JSON bodies sent to `notes`. Media uploads fail with a 400 from the `failAt`-th one on. Call the returned
 *  function to restore the SDK. */
export function fakePb({ failAt = Infinity } = {}) {
  const calls: string[] = [];
  const notes: Record<string, unknown>[] = [];
  let uploads = 0;
  let saves = 0;
  const json = (status: number, body: unknown) =>
    new Response(status === 204 ? null : JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });

  // beforeSend sees the body before the SDK serializes it: an object, or FormData when it carries a file.
  const fields = (body: unknown): Record<string, unknown> =>
    body instanceof FormData
      ? Object.fromEntries(body.entries())
      : typeof body === "string"
        ? JSON.parse(body)
        : (body as Record<string, unknown>);

  const answer = async (url: string, method: string, body: unknown): Promise<Response> => {
    const [, collection, id] = new URL(url).pathname.match(/collections\/(\w+)\/records\/?(\w*)/) ?? [];
    if (collection === "notes") {
      const data = fields(body);
      notes.push(data);
      calls.push(`${method} notes${id ? ` ${id}` : ""} ${data.status ?? "fields"}`);
      return json(200, { id: id || "n1", updated: `u${++saves}`, ...data });
    }
    if (collection === "media" && method === "POST") {
      const form = fields(body);
      const name = (form.file as File).name;
      if (++uploads >= failAt) {
        calls.push(`POST media ${name} failed`);
        return json(400, {
          status: 400,
          message: "El archivo pesa demasiado.",
          data: { file: { code: "validation_media_limit", message: "Muy pesado." } },
        });
      }
      calls.push(`POST media ${name} sort=${form.sort} alt=${form.alt}`);
      const { title, alt, sort } = form;
      return json(200, { id: `m${uploads}`, collectionId: "cm", file: name, title, alt, sort: Number(sort) });
    }
    if (collection === "media" && method === "PATCH") {
      calls.push(`PATCH media ${id} ${JSON.stringify(fields(body))}`);
      return json(200, { id, ...fields(body) });
    }
    if (collection === "media" && method === "DELETE") {
      calls.push(`DELETE media ${id}`);
      return json(204, null);
    }
    throw new Error(`fakePb: unexpected ${method} ${url}`);
  };

  pb().beforeSend = (url, options) => ({
    url,
    options: { ...options, fetch: () => answer(url, options.method ?? "GET", options.body) },
  });
  const restore = () => {
    pb().beforeSend = undefined;
  };
  return { calls, notes, restore };
}
