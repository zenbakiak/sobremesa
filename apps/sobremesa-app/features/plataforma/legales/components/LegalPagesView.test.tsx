import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { server } from "@/lib/test/msw";
import es from "@/messages/es.json";
import { LegalPagesView } from "./LegalPagesView";

vi.mock("@/lib/live", () => ({ useLive: () => {} }));

const list = "*/api/collections/legal_pages/records";
const pages = [
  { id: "l1", slug: "aviso-de-privacidad", title: "Aviso de privacidad" },
  { id: "l2", slug: "terminos-y-condiciones", title: "Términos y condiciones" },
];

function renderView() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <LegalPagesView />
    </QueryClientProvider>,
  );
}

describe("LegalPagesView", () => {
  it("lists each page with the way to edit it and to see it", async () => {
    server.use(
      http.get(list, () =>
        HttpResponse.json({ page: 1, perPage: 500, totalItems: 2, totalPages: 1, items: pages }),
      ),
    );
    renderView();
    expect(screen.getByRole("status")).toHaveTextContent(es["legalAdmin.loading"]);
    const rows = await screen.findAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(within(rows[1]).getByRole("heading", { level: 2 })).toHaveTextContent("Términos y condiciones");
    expect(within(rows[1]).getByRole("link", { name: "Editar «Términos y condiciones»" })).toHaveAttribute(
      "href",
      "/plataforma/legales/l2/editar",
    );
    expect(
      within(rows[1]).getByRole("link", { name: "Ver la página «Términos y condiciones»" }),
    ).toHaveAttribute("href", "/terminos-y-condiciones");
  });

  it("says so when the pages can't load", async () => {
    server.use(http.get(list, () => HttpResponse.json({ message: "boom" }, { status: 500 })));
    renderView();
    expect(await screen.findByRole("alert")).toHaveTextContent(es["legalAdmin.loadError"]);
  });
});
