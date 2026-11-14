import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pb } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import { SaveButton } from "./SaveButton";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
afterEach(() => act(() => pb().authStore.clear()));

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
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SaveButton target="recipes/r1" />
      </QueryClientProvider>,
    );
    const button = screen.getByRole("button", { name: es["album.save"] });
    await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "false"));
    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(created).toEqual({ user: "u1", target: "recipes/r1" }));
  });
});
