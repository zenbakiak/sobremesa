import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse, type JsonBodyType } from "msw";
import { describe, expect, it, vi } from "vitest";
import { Toaster } from "@/components/ui/sonner";
import { PB_URL } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import es from "@/messages/es.json";
import { TaxonomyAdmin } from "./TaxonomyAdmin";

vi.mock("@/lib/live", () => ({ useLive: () => {} }));
// jsdom has no ResizeObserver, which Radix's Checkbox uses inside a form.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const records = (items: unknown[]) =>
  HttpResponse.json({ page: 1, perPage: 500, totalItems: items.length, totalPages: 1, items });
const taxonomies = [
  {
    id: "tx2",
    key: "season",
    name: { es: "Temporada" },
    description: "",
    multiple: true,
    sort: 0,
    hidden: true,
  },
  {
    id: "tx1",
    key: "region",
    name: { es: "Región" },
    description: "",
    multiple: false,
    sort: 1,
    hidden: false,
  },
  {
    id: "tx3",
    key: "dificultad",
    name: { es: "Dificultad" },
    description: "",
    multiple: false,
    sort: 3,
    hidden: false,
  },
];
const terms = [
  {
    id: "t1",
    taxonomy: "tx1",
    key: "linares",
    name: { es: "Linares", en: "Linares" },
    parent: "",
    meta: { synonyms: ["linarense"], fdc: 7 },
    sort: 0,
    active: true,
  },
  {
    id: "t2",
    taxonomy: "tx1",
    key: "cadereyta",
    name: { es: "Cadereyta" },
    parent: "",
    meta: null,
    sort: 1,
    active: false,
  },
  {
    id: "t4",
    taxonomy: "tx1",
    key: "centro",
    name: { es: "Centro" },
    parent: "t1",
    meta: null,
    sort: 2,
    active: true,
  },
  {
    id: "t3",
    taxonomy: "tx2",
    key: "cuaresma",
    name: { es: "Cuaresma" },
    parent: "",
    meta: null,
    sort: 0,
    active: true,
  },
];
const none = { recipes: 0, notes: 0, ingredients: 0, children: 0 };
const usage = {
  t1: { recipes: 2, notes: 1, ingredients: 0, children: 1 },
  t2: none,
  t3: { ...none, ingredients: 1 },
  t4: { ...none, recipes: 1 },
};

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

type Sent = { method: string; path: string; body?: unknown };
type Fail = { status: number; json: JsonBodyType };

/** The fake server: taxonomies, terms and their uses (counting the reads of each), and the writes it got. A write
 *  fails with 403 under `failSaves`, or as `fail` says for its path; a move answers `moved` and a removal `cleared`. */
const movedAll = { recipes: 2, notes: 1, ingredients: 0, children: 1 };
function fakeServer({
  failSaves = false,
  fail = {},
  moved = movedAll,
  cleared = { recipes: 2, notes: 1 },
}: {
  failSaves?: boolean;
  fail?: Record<string, Fail>;
  moved?: typeof movedAll;
  cleared?: { recipes: number; notes: number };
} = {}) {
  const sent: Sent[] = [];
  const reads = { taxonomies: 0, terms: 0, usage: 0 };
  const write = async ({ request }: { request: Request }) => {
    const path = new URL(request.url).pathname;
    const text = await request.text();
    const body = text ? JSON.parse(text) : undefined;
    sent.push({ method: request.method, path, body });
    if (failSaves) return HttpResponse.json({ message: "Forbidden." }, { status: 403 });
    if (fail[path]) return HttpResponse.json(fail[path].json, { status: fail[path].status });
    if (request.method === "DELETE") return new HttpResponse(null, { status: 204 });
    if (path.endsWith("/move")) return HttpResponse.json(moved);
    if (path.endsWith("/clear")) return HttpResponse.json(cleared);
    return HttpResponse.json({ id: path.split("/").pop(), ...(body as object) });
  };
  server.use(
    http.get(`${PB_URL}/api/collections/taxonomies/records`, ({ request }) => {
      reads.taxonomies++;
      return sortedList(request, taxonomies);
    }),
    http.get(`${PB_URL}/api/collections/terms/records`, ({ request }) => {
      reads.terms++;
      return sortedList(request, terms);
    }),
    http.get(`${PB_URL}/api/sobremesa/terms/usage`, () => {
      reads.usage++;
      return HttpResponse.json(usage);
    }),
    http.post(`${PB_URL}/api/collections/:collection/records`, write),
    http.patch(`${PB_URL}/api/collections/:collection/records/:id`, write),
    http.delete(`${PB_URL}/api/collections/:collection/records/:id`, write),
    http.post(`${PB_URL}/api/sobremesa/terms/:id/move`, write),
    http.post(`${PB_URL}/api/sobremesa/terms/:id/clear`, write),
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TaxonomyAdmin />
      <Toaster />
    </QueryClientProvider>,
  );
  return { sent, reads };
}

const refused = (message: string, data = {}) => ({ status: 400, json: { status: 400, message, data } });
const say = (key: keyof typeof es, name = "") => es[key].replace("{name}", name);
const taxonomyBox = (name: string) =>
  screen.findByRole("checkbox", { name: say("taxonomyAdmin.taxonomyVisible", name) });
const button = (key: keyof typeof es, name?: string) => screen.getByRole("button", { name: say(key, name) });
/** Opens a taxonomy's accordion item, once the page has loaded, and answers its content. */
async function expand(name: string) {
  await taxonomyBox(name);
  await userEvent.click(screen.getByRole("button", { name }));
  return within(screen.getByRole("region", { name }));
}

describe("TaxonomyAdmin", () => {
  it("lists the visible taxonomies by sort, then the hidden ones, each with its values and their visibility", async () => {
    fakeServer();
    expect(await taxonomyBox("Región")).toBeChecked();
    expect(await taxonomyBox("Temporada")).not.toBeChecked();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => within(h).getByRole("button").id)).toEqual(
      ["Región", "Dificultad", "Temporada"].map((name) => screen.getByRole("button", { name }).id),
    );
    const region = await expand("Región");
    expect(region.getByRole("checkbox", { name: "Linares" })).toBeChecked();
    expect(region.getByRole("checkbox", { name: "Cadereyta" })).not.toBeChecked();
    await expand("Temporada");
    expect(screen.getByText(es["taxonomyAdmin.hiddenNote"])).toBeInTheDocument();
  });

  it("keeps every taxonomy closed until opened, several open at once, and sums each up in its header", async () => {
    fakeServer();
    await taxonomyBox("Región");
    const region = screen.getByRole("button", { name: "Región" });
    expect(region).toHaveAttribute("aria-expanded", "false");
    expect(region).toHaveAccessibleDescription("3 valores");
    expect(screen.getByRole("button", { name: "Temporada" })).toHaveAccessibleDescription("1 valor · oculta");
    expect(screen.getByRole("button", { name: "Dificultad" })).toHaveAccessibleDescription("0 valores");
    expect(screen.queryByRole("region", { name: "Región" })).toBeNull();
    expect(screen.queryByRole("checkbox", { name: "Linares" })).toBeNull();

    await expand("Región");
    expect(region).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("checkbox", { name: "Linares" })).toBeInTheDocument();
    await expand("Temporada");
    expect(screen.getByRole("region", { name: "Región" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Cuaresma" })).toBeInTheDocument();

    await userEvent.click(region);
    expect(region).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("checkbox", { name: "Linares" })).toBeNull();
    expect(screen.getByRole("checkbox", { name: "Cuaresma" })).toBeInTheDocument();
  });

  it("moves a visible taxonomy among the visible ones, saving only the sorts that change", async () => {
    const { sent, reads } = fakeServer();
    await expand("Región");
    expect(screen.queryByRole("button", { name: say("taxonomyAdmin.moveUp", "Temporada") })).toBeNull();
    expect(screen.queryByRole("button", { name: say("taxonomyAdmin.moveDown", "Temporada") })).toBeNull();
    expect(button("taxonomyAdmin.moveUp", "Región")).toBeDisabled();
    expect(button("taxonomyAdmin.moveDown", "Dificultad")).toBeDisabled();
    const before = reads.taxonomies;
    await userEvent.click(button("taxonomyAdmin.moveDown", "Región"));
    await waitFor(() => expect(reads.taxonomies).toBeGreaterThan(before));
    // Visible: Región (1), Dificultad (3) → Dificultad 0, Región 1 (unchanged); hidden Temporada keeps its 0.
    expect(sent).toEqual([
      { method: "PATCH", path: "/api/collections/taxonomies/records/tx3", body: { sort: 0 } },
    ]);
  });

  it("moves a visible taxonomy up past the first one", async () => {
    const { sent } = fakeServer();
    await expand("Región");
    await userEvent.click(button("taxonomyAdmin.moveUp", "Dificultad"));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent.map(({ path, body }) => [path, body])).toEqual([
      ["/api/collections/taxonomies/records/tx3", { sort: 0 }],
    ]);
  });

  it("hides a taxonomy and a value when their box is unchecked, and shows them when checked", async () => {
    const { sent } = fakeServer();
    await expand("Región");
    await userEvent.click(await taxonomyBox("Región"));
    await userEvent.click(screen.getByRole("checkbox", { name: "Linares" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Cadereyta" }));
    await userEvent.click(await taxonomyBox("Temporada"));
    await waitFor(() => expect(sent).toHaveLength(4));
    expect(sent.map(({ path, body }) => [path, body])).toEqual([
      ["/api/collections/taxonomies/records/tx1", { hidden: true }],
      ["/api/collections/terms/records/t1", { active: false }],
      ["/api/collections/terms/records/t2", { active: true }],
      ["/api/collections/taxonomies/records/tx2", { hidden: false }],
    ]);
  });

  it("puts the box back and says so when the save fails", async () => {
    const { sent } = fakeServer({ failSaves: true });
    const box = await taxonomyBox("Región");
    await userEvent.click(box);
    expect(await screen.findByText(es["taxonomyAdmin.saveError"])).toBeInTheDocument();
    await waitFor(() => expect(box).toBeChecked());
    expect(sent).toHaveLength(1);
  });

  it("says so when the taxonomy can't be read", async () => {
    server.use(
      http.get(`${PB_URL}/api/collections/taxonomies/records`, () => HttpResponse.json({}, { status: 500 })),
      http.get(`${PB_URL}/api/collections/terms/records`, () => records(terms)),
      http.get(`${PB_URL}/api/sobremesa/terms/usage`, () => HttpResponse.json(usage)),
    );
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <TaxonomyAdmin />
      </QueryClientProvider>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(es["taxonomyAdmin.loadError"]);
  });

  it("shows what uses each value and its synonyms", async () => {
    fakeServer();
    const region = await expand("Región");
    expect(region.getByText("2 recetas, 1 memoria, 1 valor hijo")).toBeInTheDocument();
    expect(region.getByText("0 recetas, 0 memorias")).toBeInTheDocument();
    expect(region.getByText("1 receta, 0 memorias")).toBeInTheDocument();
    expect(
      region.getByText(es["taxonomyAdmin.synonymsList"].replace("{list}", "linarense")),
    ).toBeInTheDocument();
  });

  it("creates a taxonomy with its name, description and multiple, without key nor sort", async () => {
    const { sent } = fakeServer();
    await userEvent.click(await screen.findByRole("button", { name: es["taxonomyAdmin.newTaxonomy"] }));
    const dialog = within(screen.getByRole("dialog"));
    await userEvent.type(dialog.getByLabelText(es["taxonomyAdmin.taxonomyName"]), "Ocasión");
    await userEvent.type(dialog.getByLabelText(es["taxonomyAdmin.description"]), "Para cuándo se cocina.");
    await userEvent.click(dialog.getByLabelText(es["taxonomyAdmin.multiple"]));
    await userEvent.click(dialog.getByRole("button", { name: es["taxonomyAdmin.createTaxonomy"] }));
    expect(await screen.findByText(es["taxonomyAdmin.taxonomySaved"])).toBeInTheDocument();
    expect(sent).toEqual([
      {
        method: "POST",
        path: "/api/collections/taxonomies/records",
        body: { name: { es: "Ocasión" }, description: "Para cuándo se cocina.", multiple: true },
      },
    ]);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("asks for a name before sending anything", async () => {
    const { sent } = fakeServer();
    await userEvent.click(await screen.findByRole("button", { name: es["taxonomyAdmin.newTaxonomy"] }));
    const dialog = within(screen.getByRole("dialog"));
    await userEvent.click(dialog.getByRole("button", { name: es["taxonomyAdmin.createTaxonomy"] }));
    expect(await dialog.findByText(es["taxonomyAdmin.nameRequired"])).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it("edits a taxonomy and shows the server's refusal in the form", async () => {
    const { sent } = fakeServer({
      fail: { "/api/collections/taxonomies/records/tx2": refused("La clave no se puede cambiar.") },
    });
    await expand("Temporada");
    await userEvent.click(button("taxonomyAdmin.editTaxonomyOf", "Temporada"));
    const dialog = within(screen.getByRole("dialog"));
    const name = dialog.getByLabelText(es["taxonomyAdmin.taxonomyName"]);
    expect(name).toHaveValue("Temporada");
    expect(dialog.getByLabelText(es["taxonomyAdmin.multiple"])).toBeChecked();
    await userEvent.clear(name);
    await userEvent.type(name, "Estación");
    await userEvent.click(dialog.getByRole("button", { name: es["form.save"] }));
    expect(await dialog.findByRole("alert")).toHaveTextContent("La clave no se puede cambiar.");
    expect(sent).toEqual([
      {
        method: "PATCH",
        path: "/api/collections/taxonomies/records/tx2",
        body: { name: { es: "Estación" }, description: "", multiple: true },
      },
    ]);
  });

  it("adds a visible value with its synonyms to its taxonomy, without key nor sort", async () => {
    const { sent } = fakeServer();
    await expand("Temporada");
    await userEvent.click(button("taxonomyAdmin.newTermIn", "Temporada"));
    const dialog = within(screen.getByRole("dialog"));
    await userEvent.type(dialog.getByLabelText(es["taxonomyAdmin.termName"]), "Invierno");
    await userEvent.type(dialog.getByLabelText(es["taxonomyAdmin.synonyms"]), "frío, diciembre ,");
    await userEvent.click(dialog.getByRole("button", { name: es["taxonomyAdmin.createTerm"] }));
    expect(await screen.findByText(es["taxonomyAdmin.termSaved"])).toBeInTheDocument();
    expect(sent).toEqual([
      {
        method: "POST",
        path: "/api/collections/terms/records",
        body: {
          taxonomy: "tx2",
          active: true,
          name: { es: "Invierno" },
          meta: { synonyms: ["frío", "diciembre"] },
        },
      },
    ]);
  });

  it("edits a value's synonyms, keeping its other languages and meta, and shows a field error", async () => {
    const { sent } = fakeServer({
      fail: {
        "/api/collections/terms/records/t1": refused("x", { name: { message: "Ese nombre ya existe." } }),
      },
    });
    await expand("Región");
    await userEvent.click(button("taxonomyAdmin.editOf", "Linares"));
    const dialog = within(screen.getByRole("dialog"));
    const synonyms = dialog.getByLabelText(es["taxonomyAdmin.synonyms"]);
    expect(synonyms).toHaveValue("linarense");
    await userEvent.type(synonyms, ", linares nl");
    await userEvent.click(dialog.getByRole("button", { name: es["form.save"] }));
    expect(await dialog.findByText("Ese nombre ya existe.")).toBeInTheDocument();
    expect(sent).toEqual([
      {
        method: "PATCH",
        path: "/api/collections/terms/records/t1",
        body: {
          name: { es: "Linares", en: "Linares" },
          meta: { synonyms: ["linarense", "linares nl"], fdc: 7 },
        },
      },
    ]);
  });

  it("moves a value down by saving the new sorts", async () => {
    const { sent } = fakeServer();
    await expand("Región");
    expect(button("taxonomyAdmin.moveUp", "Linares")).toBeDisabled();
    expect(button("taxonomyAdmin.moveDown", "Centro")).toBeDisabled();
    await userEvent.click(button("taxonomyAdmin.moveDown", "Linares"));
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent.map(({ path, body }) => [path, body])).toEqual([
      ["/api/collections/terms/records/t2", { sort: 0 }],
      ["/api/collections/terms/records/t1", { sort: 1 }],
    ]);
  });

  it("deletes only what nothing uses: a value in use or a taxonomy with values can't", async () => {
    const { sent } = fakeServer();
    await expand("Región");
    await expand("Dificultad");
    const linares = button("taxonomyAdmin.deleteTermOf", "Linares");
    expect(linares).toBeDisabled();
    expect(linares).toHaveAccessibleDescription(es["taxonomyAdmin.termInUse"]);
    const region = button("taxonomyAdmin.deleteTaxonomyOf", "Región");
    expect(region).toBeDisabled();
    expect(region).toHaveAccessibleDescription(es["taxonomyAdmin.taxonomyHasTerms"]);
    expect(button("taxonomyAdmin.deleteTaxonomyOf", "Dificultad")).toBeEnabled();

    await userEvent.click(button("taxonomyAdmin.deleteTermOf", "Cadereyta"));
    await userEvent.click(screen.getByRole("button", { name: es["taxonomyAdmin.deleteConfirm"] }));
    expect(await screen.findByText(es["taxonomyAdmin.termDeleted"])).toBeInTheDocument();
    expect(sent).toEqual([{ method: "DELETE", path: "/api/collections/terms/records/t2", body: undefined }]);
  });

  it("shows the server's reason when a delete is refused", async () => {
    const reason = "La taxonomía tiene términos; bórralos antes de borrarla.";
    fakeServer({ fail: { "/api/collections/taxonomies/records/tx3": refused(reason) } });
    await expand("Dificultad");
    await userEvent.click(button("taxonomyAdmin.deleteTaxonomyOf", "Dificultad"));
    await userEvent.click(screen.getByRole("button", { name: es["taxonomyAdmin.deleteConfirm"] }));
    expect(await screen.findByText(reason)).toBeInTheDocument();
  });

  it("moves a value's uses to another of its taxonomy, then reads everything again and says what moved", async () => {
    const { sent, reads } = fakeServer();
    await expand("Región");
    expect(screen.queryByRole("button", { name: say("taxonomyAdmin.moveOf", "Cadereyta") })).toBeNull();
    await userEvent.click(button("taxonomyAdmin.moveOf", "Linares"));
    const dialog = within(screen.getByRole("dialog"));
    // Not itself, not Centro (under Linares), not Cuaresma (another taxonomy).
    expect(dialog.getAllByRole("radio").map((r) => r.closest("label")?.textContent)).toEqual(["Cadereyta"]);
    const search = dialog.getByLabelText(es["taxonomyAdmin.moveSearch"]);
    await userEvent.type(search, "zz");
    expect(dialog.queryAllByRole("radio")).toEqual([]);
    expect(dialog.getByText(es["taxonomyAdmin.moveNone"])).toBeInTheDocument();
    await userEvent.clear(search);
    const confirm = dialog.getByRole("button", { name: es["taxonomyAdmin.moveConfirm"] });
    expect(confirm).toBeDisabled();
    await userEvent.click(dialog.getByRole("radio", { name: "Cadereyta" }));
    const before = { ...reads };
    await userEvent.click(confirm);

    expect(
      await screen.findByText("Se movió lo asociado: 2 recetas, 1 memoria y 1 valor hijo."),
    ).toBeInTheDocument();
    expect(sent).toEqual([{ method: "POST", path: "/api/sobremesa/terms/t1/move", body: { to: "t2" } }]);
    expect(reads.taxonomies).toBeGreaterThan(before.taxonomies);
    expect(reads.terms).toBeGreaterThan(before.terms);
    expect(reads.usage).toBeGreaterThan(before.usage);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("keeps the move dialog open with the server's reason when it refuses", async () => {
    const reason = "El destino no puede estar dentro del término que mueves.";
    fakeServer({ fail: { "/api/sobremesa/terms/t1/move": refused(reason) } });
    await expand("Región");
    await userEvent.click(button("taxonomyAdmin.moveOf", "Linares"));
    const dialog = within(screen.getByRole("dialog"));
    await userEvent.click(dialog.getByRole("radio", { name: "Cadereyta" }));
    await userEvent.click(dialog.getByRole("button", { name: es["taxonomyAdmin.moveConfirm"] }));
    expect(await dialog.findByRole("alert")).toHaveTextContent(reason);
  });

  it("names only what moved when there were no recipes nor memories", async () => {
    fakeServer({ moved: { recipes: 0, notes: 0, ingredients: 2, children: 1 } });
    await expand("Región");
    await userEvent.click(button("taxonomyAdmin.moveOf", "Linares"));
    const dialog = within(screen.getByRole("dialog"));
    await userEvent.click(dialog.getByRole("radio", { name: "Cadereyta" }));
    await userEvent.click(dialog.getByRole("button", { name: es["taxonomyAdmin.moveConfirm"] }));
    expect(
      await screen.findByText("Se movió lo asociado: 2 ingredientes y 1 valor hijo."),
    ).toBeInTheDocument();
  });

  it("says nothing moved when the server changed nothing", async () => {
    fakeServer({ moved: { recipes: 0, notes: 0, ingredients: 0, children: 0 } });
    await expand("Región");
    await userEvent.click(button("taxonomyAdmin.moveOf", "Linares"));
    const dialog = within(screen.getByRole("dialog"));
    await userEvent.click(dialog.getByRole("radio", { name: "Cadereyta" }));
    await userEvent.click(dialog.getByRole("button", { name: es["taxonomyAdmin.moveConfirm"] }));
    expect(await screen.findByText(es["taxonomyAdmin.movedNothing"])).toBeInTheDocument();
  });

  it("takes a value off its recipes and memories, then reads everything again and says what lost it", async () => {
    const { sent, reads } = fakeServer();
    await expand("Región");
    expect(screen.queryByRole("button", { name: say("taxonomyAdmin.clearOf", "Cadereyta") })).toBeNull();
    expect(button("taxonomyAdmin.clearOf", "Centro")).toBeInTheDocument();
    await expand("Temporada");
    // An ingredient's category, not a recipe's nor a memory's: it moves, there's nothing to take off.
    expect(button("taxonomyAdmin.moveOf", "Cuaresma")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: say("taxonomyAdmin.clearOf", "Cuaresma") })).toBeNull();
    await userEvent.click(button("taxonomyAdmin.clearOf", "Linares"));
    const dialog = within(screen.getByRole("alertdialog"));
    expect(dialog.getByText(/deja de estar en 2 recetas, 1 memoria\./)).toBeInTheDocument();
    const before = { ...reads };
    await userEvent.click(dialog.getByRole("button", { name: es["taxonomyAdmin.clearConfirm"] }));

    expect(await screen.findByText("Se quitó «Linares» de 2 recetas y 1 memoria.")).toBeInTheDocument();
    expect(sent).toEqual([{ method: "POST", path: "/api/sobremesa/terms/t1/clear", body: undefined }]);
    expect(reads.taxonomies).toBeGreaterThan(before.taxonomies);
    expect(reads.terms).toBeGreaterThan(before.terms);
    expect(reads.usage).toBeGreaterThan(before.usage);
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });

  it("names only what lost the value, or that nothing did", async () => {
    fakeServer({ cleared: { recipes: 1, notes: 0 } });
    await expand("Región");
    await userEvent.click(button("taxonomyAdmin.clearOf", "Centro"));
    await userEvent.click(screen.getByRole("button", { name: es["taxonomyAdmin.clearConfirm"] }));
    expect(await screen.findByText("Se quitó «Centro» de 1 receta.")).toBeInTheDocument();
  });

  it("says nothing had the value when the server took it off nothing", async () => {
    fakeServer({ cleared: { recipes: 0, notes: 0 } });
    await expand("Región");
    await userEvent.click(button("taxonomyAdmin.clearOf", "Linares"));
    await userEvent.click(screen.getByRole("button", { name: es["taxonomyAdmin.clearConfirm"] }));
    expect(await screen.findByText(say("taxonomyAdmin.clearedNothing", "Linares"))).toBeInTheDocument();
  });

  it.each([
    [400, "El término ya no está en recetas."],
    [403, "Solo un admin quita términos."],
    [404, "No existe ese término."],
  ])("keeps the removal dialog open with the server's reason on a %i", async (status, message) => {
    const { reads } = fakeServer({
      fail: { "/api/sobremesa/terms/t1/clear": { status, json: { status, message, data: {} } } },
    });
    await expand("Región");
    await userEvent.click(button("taxonomyAdmin.clearOf", "Linares"));
    const dialog = within(screen.getByRole("alertdialog"));
    const before = { ...reads };
    await userEvent.click(dialog.getByRole("button", { name: es["taxonomyAdmin.clearConfirm"] }));
    expect(await dialog.findByRole("alert")).toHaveTextContent(message);
    expect(reads).toEqual(before);
  });
});
