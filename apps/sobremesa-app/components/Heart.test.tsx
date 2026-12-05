import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import es from "@/messages/es.json";
import { server } from "@/lib/test/msw";
import { Heart } from "./Heart";

const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("@/lib/analytics", () => ({ track }));
beforeEach(() => track.mockClear());

const target = "recipes/r1";
const hearts = (n: number) =>
  es[n === 1 ? "stats.hearts.one" : "stats.hearts.other"].replace("{n}", String(n));

/** The badge as seen (`shown`, hidden from screen readers) and the count as read, once: in full, as the button's
 *  description, from a hidden text that is not read again on its own. */
async function expectCount(button: HTMLElement, n: number, shown: string) {
  await waitFor(() => expect(button).toHaveAccessibleDescription(hearts(n)));
  const full = document.getElementById(button.getAttribute("aria-describedby")!)!;
  expect(full).not.toBeVisible();
  expect(screen.getAllByText(hearts(n))).toEqual([full]);
  const badge = document.querySelector("[data-slot=badge]")!;
  expect(badge.textContent).toBe(shown);
  expect(badge).toHaveAttribute("aria-hidden", "true");
}

function renderHeart() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <Heart target={target} />
    </QueryClientProvider>,
  );
  return screen.getByRole("button", { name: es["stats.like"] });
}

function statsHandler(liked: boolean, n: number, visitor: { value?: string | null } = {}) {
  return http.get("*/api/sobremesa/stats", ({ request }) => {
    visitor.value = request.headers.get("X-Visitor");
    expect(new URL(request.url).searchParams.get("targets")).toBe(target);
    return HttpResponse.json({ [target]: { impressions: 4, views: 2, likes: n, liked } });
  });
}

describe("Heart", () => {
  it("cuts a big count short in the badge and reads it in full", async () => {
    server.use(statsHandler(false, 1234));
    const button = renderHeart();
    await expectCount(button, 1234, "1.2k");
  });

  it("has no badge, and no description, at zero hearts", async () => {
    let asked = false;
    server.use(
      http.get("*/api/sobremesa/stats", () => {
        asked = true;
        return HttpResponse.json({ [target]: { impressions: 0, views: 0, likes: 0, liked: false } });
      }),
    );
    const button = renderHeart();
    await waitFor(() => expect(asked).toBe(true));
    expect(button).not.toHaveAttribute("aria-describedby");
    expect(document.querySelector("[data-slot=badge]")).toBeNull();
  });

  it("shows the server's state with the anonymous visitor id", async () => {
    const visitor: { value?: string | null } = {};
    server.use(statsHandler(true, 3, visitor));
    const button = renderHeart();
    await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "true"));
    await expectCount(button, 3, "3");
    expect(screen.queryByText(/Corazones:/)).not.toBeInTheDocument();
    expect(visitor.value).toMatch(/^[\w-]{16,64}$/);
  });

  it("gives a heart and takes it back", async () => {
    const sent: unknown[] = [];
    server.use(
      statsHandler(false, 2),
      http.post("*/api/sobremesa/like", async ({ request }) => {
        const body = (await request.json()) as { target: string; liked: boolean };
        sent.push(body);
        return HttpResponse.json({ likes: body.liked ? 3 : 2, liked: body.liked });
      }),
    );
    const button = renderHeart();
    await expectCount(button, 2, "2");
    expect(button).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(button);
    await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "true"));
    await expectCount(button, 3, "3");

    await userEvent.click(button);
    await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "false"));
    await expectCount(button, 2, "2");
    expect(sent).toEqual([
      { target, liked: true },
      { target, liked: false },
    ]);
    expect(track.mock.calls).toEqual([
      ["content_like_toggled", { liked: true }],
      ["content_like_toggled", { liked: false }],
    ]);
  });

  it("undoes the change and says so when the server refuses it", async () => {
    server.use(
      statsHandler(false, 2),
      http.post("*/api/sobremesa/like", () => HttpResponse.json({ message: "nope" }, { status: 400 })),
    );
    const button = renderHeart();
    await expectCount(button, 2, "2");
    await userEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent(es["stats.likeError"]);
    expect(button).toHaveAttribute("aria-pressed", "false");
    await expectCount(button, 2, "2");
  });
});
