import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";
import { pb, PB_URL } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import { signInAs } from "@/lib/test/session";
import { authMethodsQuery, changePassword, updateProfile } from "./queries";

const userUrl = `${PB_URL}/api/collections/users/records/u1`;
const record = { id: "u1", collectionName: "users", name: "Ana", bio: "", updated: "2026-11-07" };

afterEach(() => pb().authStore.clear());

describe("updateProfile", () => {
  it("sends JSON without a new photo, so the current one stays", async () => {
    let body: unknown;
    server.use(
      http.patch(userUrl, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(record);
      }),
    );
    await updateProfile("u1", { name: "Ana", bio: "Cocino.", avatar: undefined });
    expect(body).toEqual({ name: "Ana", bio: "Cocino." });
  });

  it("uploads the picked photo as multipart", async () => {
    // jsdom's File can't cross undici's FormData into MSW, so this one stops at the SDK's fetch.
    let body: unknown;
    pb().beforeSend = (url, options) => {
      body = options.body;
      return { url, options: { ...options, fetch: async () => HttpResponse.json(record) } };
    };
    const file = new File(["png"], "ana.png", { type: "image/png" });
    try {
      await updateProfile("u1", { name: "Ana", bio: "", avatar: file });
    } finally {
      pb().beforeSend = undefined;
    }
    expect(body).toBeInstanceOf(FormData);
    expect((body as FormData).get("avatar")).toBe(file);
    expect((body as FormData).get("name")).toBe("Ana");
  });
});

describe("changePassword", () => {
  it("signs in again with the new password, since the change invalidates the token", async () => {
    signInAs({ id: "u1", name: "Ana" });
    const calls: string[] = [];
    server.use(
      http.patch(userUrl, () => {
        calls.push("update");
        return HttpResponse.json(record);
      }),
      http.post(`${PB_URL}/api/collections/users/auth-with-password`, async ({ request }) => {
        calls.push(`auth ${JSON.stringify(await request.json())}`);
        return HttpResponse.json({ token: "nuevo", record });
      }),
    );
    await changePassword(
      { id: "u1", email: "ana@ejemplo.mx" },
      { oldPassword: "vieja", password: "nueva1234", passwordConfirm: "nueva1234" },
    );
    expect(calls).toEqual(["update", 'auth {"identity":"ana@ejemplo.mx","password":"nueva1234"}']);
    expect(pb().authStore.token).toBe("nuevo");
  });
});

describe("authMethodsQuery", () => {
  const methods = (enabled: boolean) =>
    server.use(
      http.get(`${PB_URL}/api/collections/users/auth-methods`, () =>
        HttpResponse.json({
          password: { enabled: true, identityFields: ["email"] },
          oauth2: { enabled, providers: [{ name: "google", displayName: "Google" }] },
        }),
      ),
    );

  it("lists the OAuth2 providers when OAuth2 is on", async () => {
    methods(true);
    expect((await authMethodsQuery.queryFn!({} as never)).map((p) => p.name)).toEqual(["google"]);
  });

  it("lists none when OAuth2 is off", async () => {
    methods(false);
    expect(await authMethodsQuery.queryFn!({} as never)).toEqual([]);
  });
});
