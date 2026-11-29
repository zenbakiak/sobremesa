import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { server } from "@/lib/test/msw";
import { MemoryEditRedirect } from "./MemoryEditRedirect";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
afterEach(() => replace.mockReset());

const note = "*/api/collections/notes/records/n1";

function renderRedirect() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryEditRedirect id="n1" />
    </QueryClientProvider>,
  );
}

describe("MemoryEditRedirect", () => {
  it("sends the old editor to the album form of the memory's recipe", async () => {
    server.use(
      http.get(note, () =>
        HttpResponse.json({ id: "n1", recipe: "r1", expand: { recipe: { slug: "caldo", title: "Caldo" } } }),
      ),
    );
    renderRedirect();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/plataforma/recetas/caldo/memorias/n1/edit"));
  });

  it("sends a memory without a recipe to Mis memorias", async () => {
    server.use(http.get(note, () => HttpResponse.json({ id: "n1", recipe: "" })));
    renderRedirect();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/plataforma/memorias"));
  });

  it("sends to Mis memorias when the memory can't be read", async () => {
    server.use(http.get(note, () => HttpResponse.json({ message: "no" }, { status: 404 })));
    renderRedirect();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/plataforma/memorias"));
  });
});
