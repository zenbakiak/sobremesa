import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { Toaster } from "@/components/ui/sonner";
import { PB_URL } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import es from "@/messages/es.json";
import { TaxonomyAdmin } from "./TaxonomyAdmin";

vi.mock("@/lib/live", () => ({ useLive: () => {} }));

const records = (items: unknown[]) =>
  HttpResponse.json({ page: 1, perPage: 500, totalItems: items.length, totalPages: 1, items });
const taxonomies = [
  { id: "tx2", key: "season", name: { es: "Temporada" }, sort: 2, hidden: true },
  { id: "tx1", key: "region", name: { es: "Región" }, sort: 1, hidden: false },
];
const terms = [
  { id: "t1", taxonomy: "tx1", key: "linares", name: { es: "Linares" }, sort: 0, active: true },
  { id: "t2", taxonomy: "tx1", key: "cadereyta", name: { es: "Cadereyta" }, sort: 1, active: false },
  { id: "t3", taxonomy: "tx2", key: "cuaresma", name: { es: "Cuaresma" }, sort: 0, active: true },
];

/** Like PocketBase, a list sorted by a field the records lack is a 400 (neither collection has `created`). */
function sortedList(request: Request, items: { sort: number }[]) {
  const fields = (new URL(request.url).searchParams.get("sort") ?? "").split(",").filter(Boolean);
  if (fields.some((f) => !(f.replace(/^[-+]/, "") in items[0])))
    return HttpResponse.json(
      { message: "Something went wrong while processing your request." },
      { status: 400 },
    );
  return records([...items].sort((a, b) => a.sort - b.sort));
}

/** The fake server: taxonomies and terms sorted as asked, and the patches it got (or a failure on every patch). */
function fakeServer({ failSaves = false } = {}) {
  const patches: { collection: string; id: string; body: unknown }[] = [];
  server.use(
    http.get(`${PB_URL}/api/collections/taxonomies/records`, ({ request }) =>
      sortedList(request, taxonomies),
    ),
    http.get(`${PB_URL}/api/collections/terms/records`, ({ request }) => sortedList(request, terms)),
    http.patch(`${PB_URL}/api/collections/:collection/records/:id`, async ({ params, request }) => {
      const body = await request.json();
      patches.push({ collection: String(params.collection), id: String(params.id), body });
      if (failSaves) return HttpResponse.json({ message: "Forbidden." }, { status: 403 });
      return HttpResponse.json({ id: params.id, ...(body as object) });
    }),
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TaxonomyAdmin />
      <Toaster />
    </QueryClientProvider>,
  );
  return patches;
}

const taxonomyBox = (name: string) =>
  screen.findByRole("checkbox", { name: es["taxonomyAdmin.taxonomyVisible"].replace("{name}", name) });

describe("TaxonomyAdmin", () => {
  it("lists the taxonomies by sort, each with its values and their visibility", async () => {
    fakeServer();
    expect(await taxonomyBox("Región")).toBeChecked();
    expect(await taxonomyBox("Temporada")).not.toBeChecked();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Región",
      "Temporada",
    ]);
    const region = within(screen.getByRole("region", { name: "Región" }));
    expect(region.getByRole("checkbox", { name: "Linares" })).toBeChecked();
    expect(region.getByRole("checkbox", { name: "Cadereyta" })).not.toBeChecked();
    expect(screen.getByText(es["taxonomyAdmin.hiddenNote"])).toBeInTheDocument();
  });

  it("hides a taxonomy and a value when their box is unchecked, and shows them when checked", async () => {
    const patches = fakeServer();
    await userEvent.click(await taxonomyBox("Región"));
    await userEvent.click(screen.getByRole("checkbox", { name: "Linares" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Cadereyta" }));
    await userEvent.click(await taxonomyBox("Temporada"));
    await waitFor(() => expect(patches).toHaveLength(4));
    expect(patches).toEqual([
      { collection: "taxonomies", id: "tx1", body: { hidden: true } },
      { collection: "terms", id: "t1", body: { active: false } },
      { collection: "terms", id: "t2", body: { active: true } },
      { collection: "taxonomies", id: "tx2", body: { hidden: false } },
    ]);
  });

  it("puts the box back and says so when the save fails", async () => {
    const patches = fakeServer({ failSaves: true });
    const box = await taxonomyBox("Región");
    await userEvent.click(box);
    expect(await screen.findByText(es["taxonomyAdmin.saveError"])).toBeInTheDocument();
    await waitFor(() => expect(box).toBeChecked());
    expect(patches).toEqual([{ collection: "taxonomies", id: "tx1", body: { hidden: true } }]);
  });

  it("says so when the taxonomy can't be read", async () => {
    server.use(
      http.get(`${PB_URL}/api/collections/taxonomies/records`, () => HttpResponse.json({}, { status: 500 })),
      http.get(`${PB_URL}/api/collections/terms/records`, () => records(terms)),
    );
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <TaxonomyAdmin />
      </QueryClientProvider>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(es["taxonomyAdmin.loadError"]);
  });
});
