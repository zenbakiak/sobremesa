import { setupServer } from "msw/node";

/** Fake PocketBase for tests: add handlers per test with `server.use(http.get(...))`. */
export const server = setupServer();
