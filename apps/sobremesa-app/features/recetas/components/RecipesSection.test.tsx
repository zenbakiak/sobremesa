import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { server } from "@/lib/test/msw";
import es from "@/messages/es.json";
import { RecipesSection } from "./RecipesSection";

const list = "*/api/collections/recipes/records";
const recipe = { id: "r1", collectionId: "c", slug: "caldo", title: "Caldo", cover: "" };

/** Serves `items` and keeps the query string of the request. */
function serve(items: object[]) {
  const sent: { params?: URLSearchParams } = {};
  server.use(
    http.get(list, ({ request }) => {
      sent.params = new URL(request.url).searchParams;
      return HttpResponse.json({ page: 1, perPage: 10, totalItems: -1, totalPages: -1, items });
    }),
  );
  return sent;
}

function renderSection() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RecipesSection />
    </QueryClientProvider>,
  );
}

describe("RecipesSection", () => {
  afterEach(() => vi.restoreAllMocks());

  it("asks PocketBase for ten published recipes at random, with author and terms", async () => {
    const sent = serve([recipe]);
    renderSection();
    await screen.findByRole("group", { name: es["home.recipesTitle"] });
    expect(sent.params?.get("filter")).toBe('status = "published"');
    expect(sent.params?.get("sort")).toBe("@random");
    expect(sent.params?.get("perPage")).toBe("10");
    expect(sent.params?.get("expand")).toBe("author,terms,terms.taxonomy");
    expect(sent.params?.get("skipTotal")).toBe("true");
  });

  it("shows a placeholder while loading, then the carousel", async () => {
    serve([recipe]);
    renderSection();
    expect(screen.getByRole("heading", { level: 2, name: es["home.recipesTitle"] })).toBeInTheDocument();
    expect(screen.getByRole("status", { name: es["home.recipesLoading"] })).toBeInTheDocument();
    expect(await screen.findByRole("group", { name: es["home.recipesTitle"] })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Caldo/ })).toHaveAttribute("href", "/recetas/caldo");
    expect(screen.queryByRole("status", { name: es["home.recipesLoading"] })).not.toBeInTheDocument();
    expect(screen.queryByText(es["home.recipesEmpty"])).not.toBeInTheDocument();
  });

  it("shows the empty state without recipes", async () => {
    serve([]);
    renderSection();
    expect(await screen.findByText(es["home.recipesEmpty"])).toBeInTheDocument();
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
  });

  it("shows the empty state and logs when PocketBase fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get(list, () => HttpResponse.json({ message: "boom" }, { status: 500 })));
    renderSection();
    expect(await screen.findByText(es["home.recipesEmpty"])).toBeInTheDocument();
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
    expect(log).toHaveBeenCalledWith("home: could not list the recipes", expect.anything());
  });
});
