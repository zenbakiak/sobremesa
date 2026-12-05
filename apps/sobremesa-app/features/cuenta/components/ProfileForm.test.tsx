import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pb } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import es from "@/messages/es.json";
import type { Account } from "../queries";
import { ProfileForm } from "./ProfileForm";

// jsdom has no EventSource for PocketBase realtime, nor a canvas: the compression library is faked.
vi.mock("./useAccountLive", () => ({ useAccountLive: () => false }));
const compress = vi.hoisted(() => vi.fn());
vi.mock("browser-image-compression", () => ({ default: compress }));
const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("@/lib/analytics", () => ({ track }));

const MB = 1024 * 1024;
const account = {
  id: "u1",
  collectionId: "_pb_users_auth_",
  collectionName: "users",
  name: "Ana",
  bio: "",
  avatar: "",
  updated: "2026-11-16 10:00:00.000Z",
} as unknown as Account;

const photo = () => new File([new Uint8Array(5 * MB)], "yo.jpg", { type: "image/jpeg" });
const webp = (bytes: number) => new File([new Uint8Array(bytes)], "x", { type: "image/webp" });
const input = () => screen.getByLabelText(es["profile.avatar"]);
const save = () => userEvent.click(screen.getByRole("button", { name: es["form.save"] }));

function renderForm() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ProfileForm account={account} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  compress.mockReset();
  track.mockClear();
});
afterEach(() => {
  pb().beforeSend = undefined;
});

describe("ProfileForm", () => {
  it("counts a saved profile without its text, and whether the photo changed", async () => {
    let body: unknown;
    server.use(
      http.patch("*/api/collections/users/records/u1", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...account, name: "Ana Luz" });
      }),
    );
    renderForm();
    await userEvent.type(screen.getByLabelText(es["auth.name"]), " Luz");
    await save();
    expect(await screen.findByRole("status")).toHaveTextContent(es["form.saved"]);
    expect(body).toEqual({ name: "Ana Luz", bio: "" });
    expect(track.mock.calls).toEqual([["profile_updated", { avatar_updated: false }]]);
  });
});

describe("ProfileForm avatar", () => {
  it("makes a 5 MB photo smaller (800 px) while the field is disabled, then uploads it", async () => {
    // jsdom's File can't cross undici's FormData into MSW (queries.test.ts), so this stops at the SDK's fetch.
    let avatar: FormDataEntryValue | null = null;
    const saved = { ...account, avatar: "yo.webp", updated: "2026-11-16 10:01:00.000Z" };
    pb().beforeSend = (url, options) => {
      avatar = (options.body as FormData).get("avatar");
      return { url, options: { ...options, fetch: async () => HttpResponse.json(saved) } };
    };
    let done: (f: File) => void = () => {};
    compress.mockReturnValue(new Promise<File>((resolve) => (done = resolve)));
    renderForm();
    await userEvent.upload(input(), photo());
    await waitFor(() => expect(input()).toBeDisabled());
    expect(screen.getByText(es["profile.avatarBusy"])).toBeInTheDocument();
    expect(compress.mock.calls[0][1]).toMatchObject({ maxWidthOrHeight: 800 });

    done(webp(900_000));
    await waitFor(() => expect(input()).toBeEnabled());
    await save();
    expect(await screen.findByRole("status")).toHaveTextContent(es["form.saved"]);
    expect(avatar).toMatchObject({ name: "yo.webp", size: 900_000 });
    expect(track.mock.calls).toEqual([["profile_updated", { avatar_updated: true }]]);
  });

  it("refuses a photo that still weighs 2.5 MB and a GIF", async () => {
    compress.mockResolvedValue(webp(2.5 * MB));
    renderForm();
    await userEvent.upload(input(), photo());
    expect(await screen.findByText(es["form.avatarSize"].replace("{n}", "2"))).toBeInTheDocument();

    await userEvent.upload(input(), new File(["x"], "baile.gif", { type: "image/gif" }), {
      applyAccept: false,
    });
    expect(await screen.findByText(es["images.type"])).toBeInTheDocument();
    expect(compress).toHaveBeenCalledTimes(1);
  });
});
