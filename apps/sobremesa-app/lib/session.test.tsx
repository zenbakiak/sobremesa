import { act, renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Role } from "@sobremesa/shared";
import { server } from "./test/msw";

const refreshUrl = "*/api/collections/users/auth-refresh";

const visibilityListeners: EventListenerOrEventListenerObject[] = [];

/** The session store keeps module state (it refreshes on its first subscriber), so each test loads it afresh with a
 *  stored admin session, as if the page had just opened. The tab listener it adds is removed after the test, so only
 *  this test's copy of the store answers. */
async function openAsAdmin() {
  vi.resetModules();
  const add = document.addEventListener.bind(document);
  vi.spyOn(document, "addEventListener").mockImplementation((type, listener, options) => {
    if (type === "visibilitychange") visibilityListeners.push(listener);
    add(type, listener, options);
  });
  const { signInAs } = await import("./test/session");
  const { pb } = await import("./pb");
  const { useSession } = await import("./session");
  signInAs({ id: "u1", name: "Ana", role: "admin" });
  return { pb, hook: renderHook(() => useSession()) };
}

/** The server's answer: the same person, now with `role`. */
const refreshedAs = (role: Role) =>
  http.post(refreshUrl, async ({ request }) =>
    HttpResponse.json({
      token: request.headers.get("Authorization"),
      record: { id: "u1", collectionId: "_pb_users_auth_", collectionName: "users", name: "Ana", role },
    }),
  );

function becomeVisible() {
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

afterEach(async () => {
  const { pb } = await import("./pb");
  act(() => pb().authStore.clear());
  vi.restoreAllMocks();
  visibilityListeners.splice(0).forEach((l) => document.removeEventListener("visibilitychange", l));
});

describe("useSession", () => {
  it("takes the role from the server when the page opens, not the one stored at sign in", async () => {
    server.use(refreshedAs("editor"));
    const { hook } = await openAsAdmin();
    await waitFor(() => expect(hook.result.current?.role).toBe("editor"));
  });

  it("asks again when the tab becomes visible", async () => {
    const { hook } = await openAsAdmin();
    await waitFor(() => expect(hook.result.current?.role).toBe("admin"));
    server.use(refreshedAs("author"));
    becomeVisible();
    await waitFor(() => expect(hook.result.current?.role).toBe("author"));
  });

  it.each([401, 403, 404])("ends the session when the server refuses the token (%i)", async (status) => {
    server.use(http.post(refreshUrl, () => HttpResponse.json({ message: "no" }, { status })));
    const { hook } = await openAsAdmin();
    await waitFor(() => expect(hook.result.current).toBeNull());
  });

  it("keeps the session, and says so, when the network fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.post(refreshUrl, () => HttpResponse.error()));
    const { hook } = await openAsAdmin();
    await waitFor(() => expect(error).toHaveBeenCalledWith("session: could not refresh", expect.anything()));
    expect(hook.result.current?.role).toBe("admin");
  });

  it("keeps the session on a server error", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.post(refreshUrl, () => HttpResponse.json({ message: "boom" }, { status: 500 })));
    const { hook } = await openAsAdmin();
    await waitFor(() => expect(error).toHaveBeenCalled());
    expect(hook.result.current?.role).toBe("admin");
  });

  it("drops an older refresh when a newer one starts, so a late answer can't undo it", async () => {
    let calls = 0;
    let answer = () => {};
    const answered = new Promise<void>((resolve) => (answer = resolve));
    const record = (role: Role) => ({
      id: "u1",
      collectionId: "_pb_users_auth_",
      collectionName: "users",
      role,
    });
    server.use(
      http.post(refreshUrl, async ({ request }) => {
        const token = request.headers.get("Authorization");
        if (++calls > 1) return HttpResponse.json({ token, record: record("editor") });
        await answered;
        return HttpResponse.json({ token, record: record("author") });
      }),
    );
    const { hook } = await openAsAdmin();
    await waitFor(() => expect(calls).toBe(1));
    becomeVisible();
    await waitFor(() => expect(hook.result.current?.role).toBe("editor"));
    answer();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(hook.result.current?.role).toBe("editor");
  });

  it("does not bring back a session signed out while the refresh was on its way", async () => {
    let answer = () => {};
    const answered = new Promise<void>((resolve) => (answer = resolve));
    let reached = false;
    server.use(
      http.post(refreshUrl, async ({ request }) => {
        reached = true;
        await answered;
        return HttpResponse.json({
          token: request.headers.get("Authorization"),
          record: {
            id: "u1",
            collectionId: "_pb_users_auth_",
            collectionName: "users",
            name: "Ana",
            role: "admin",
          },
        });
      }),
    );
    const { pb, hook } = await openAsAdmin();
    await waitFor(() => expect(reached).toBe(true));
    act(() => pb().authStore.clear());
    answer();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(hook.result.current).toBeNull();
    expect(pb().authStore.isValid).toBe(false);
  });
});
