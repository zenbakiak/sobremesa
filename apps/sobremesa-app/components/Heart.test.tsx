import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { server } from "@/lib/test/msw";
import { Heart } from "./Heart";

const target = "recipes/r1";
const likes = (n: number) => es["stats.likes"].replace("{n}", String(n));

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
  it("shows the server's state with the anonymous visitor id", async () => {
    const visitor: { value?: string | null } = {};
    server.use(statsHandler(true, 3, visitor));
    const button = renderHeart();
    await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "true"));
    expect(screen.getByText(likes(3))).toBeInTheDocument();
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
    await screen.findByText(likes(2));
    expect(button).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(button);
    await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "true"));
    expect(await screen.findByText(likes(3))).toBeInTheDocument();

    await userEvent.click(button);
    await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "false"));
    expect(await screen.findByText(likes(2))).toBeInTheDocument();
    expect(sent).toEqual([
      { target, liked: true },
      { target, liked: false },
    ]);
  });

  it("undoes the change and says so when the server refuses it", async () => {
    server.use(
      statsHandler(false, 2),
      http.post("*/api/sobremesa/like", () => HttpResponse.json({ message: "nope" }, { status: 400 })),
    );
    const button = renderHeart();
    await screen.findByText(likes(2));
    await userEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent(es["stats.likeError"]);
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText(likes(2))).toBeInTheDocument();
  });
});
