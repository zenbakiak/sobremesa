import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pb } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import { SaveButton } from "./SaveButton";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("@/lib/analytics", () => ({ track }));
beforeEach(() => vi.clearAllMocks());
afterEach(() => act(() => pb().authStore.clear()));

function renderButton() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SaveButton target="recipes/r1" />
    </QueryClientProvider>,
  );
  return screen.getByRole("button", { name: es["album.save"] });
}

const list = "*/api/collections/bookmarks/records";

describe("SaveButton", () => {
  it("saves the recipe as the signed-in person and shows it pressed", async () => {
    signInAs({ id: "u1", name: "Ana", role: "reader" });
    let created: unknown;
    server.use(
      http.get(list, () =>
        HttpResponse.json({ page: 1, perPage: 1, totalItems: 0, totalPages: 0, items: [] }),
      ),
      http.post(list, async ({ request }) => {
        created = await request.json();
        return HttpResponse.json({ id: "b1" });
      }),
    );
    const button = renderButton();
    await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "false"));
    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(created).toEqual({ user: "u1", target: "recipes/r1" }));
    expect(track.mock.calls).toEqual([["bookmark_toggled", { saved: true }]]);
  });

  it("sends an anonymous visitor to sign in, without counting a bookmark", async () => {
    const button = renderButton();
    await userEvent.click(button);
    expect(push).toHaveBeenCalledWith("/entrar?next=%2F");
    expect(track).not.toHaveBeenCalled();
  });
});
