import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { pb } from "@/lib/pb";

/** Fake PocketBase for tests: add handlers per test with `server.use(http.get(...))`. By default the session's
 *  refresh (lib/session.ts) gives back the stored session unchanged, so a test that signs in keeps its role. */
export const server = setupServer(
  http.post("*/api/collections/users/auth-refresh", () =>
    HttpResponse.json({ token: pb().authStore.token, record: pb().authStore.record }),
  ),
);
