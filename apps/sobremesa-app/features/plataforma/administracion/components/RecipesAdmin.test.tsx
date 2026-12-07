import { Activity } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Recipe } from "@sobremesa/shared";
import type { TaxonomyData } from "@/lib/taxonomy";
import { editorTaxonomyQuery } from "@/features/plataforma/editor/queries";
import { pb } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import type { AdminRecipe } from "../queries";
import { RecipesAdmin } from "./RecipesAdmin";

// /plataforma/administracion/recetas (PRD-25): the table, its filters in the URL, batches with their summary and the
// drawer. jsdom has no EventSource for PocketBase realtime, nor the ResizeObserver of Radix's checkbox (the drawer's
// form shows every field). The address is `nav.search`: the router can change it without rendering the page again
// (renderPage's `at`).
vi.mock("@/lib/live", () => ({ useLive: () => {} }));
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
const { replace, nav } = vi.hoisted(() => {
  const replace = vi.fn();
  return { replace, nav: { router: { replace }, search: new URLSearchParams() } };
});
vi.mock("next/navigation", () => ({
  useRouter: () => nav.router,
  usePathname: () => "/",
  useSearchParams: () => nav.search,
}));

const row = (id: string, title: string, extra: Partial<AdminRecipe> = {}): AdminRecipe => ({
  id,
  slug: id,
  title,
  cover: "",
  status: "published",
  author: { id: "u2", name: "Bety", avatar: "" },
  terms: [{ id: "t1", name: { es: "Nuevo León" }, taxonomy: "tx" }],
  updated: "2026-12-01 10:00:00.000Z",
  impressions: 10,
  views: 7,
  likes: 3,
  saves: 2,
  memories: 1,
  ...extra,
});
const page = (items: AdminRecipe[]) => ({
  items,
  page: 1,
  perPage: 25,
  totalItems: items.length,
  totalPages: 1,
});
let listQuery: URLSearchParams;
let listed = 0;

beforeEach(() => {
  replace.mockClear();
  signInAs({ id: "u1", name: "Ana", role: "admin" });
  server.use(
    http.get("*/api/sobremesa/admin/recipes", ({ request }) => {
      listQuery = new URL(request.url).searchParams;
      listed++;
      const q = (listQuery.get("q") ?? "").toLowerCase();
      return HttpResponse.json(
        page([row("r1", "Cabrito"), row("r2", "Machacado")].filter((r) => r.title.toLowerCase().includes(q))),
      );
    }),
  );
});
afterEach(() => act(() => pb().authStore.clear()));

function renderPage(sp: Record<string, string> = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  client.setQueryData(editorTaxonomyQuery().queryKey, {
    taxonomies: [{ id: "tx", key: "region", name: { es: "Región" } }],
    terms: [
      { id: "t1", key: "nl", taxonomy: "tx", name: { es: "Nuevo León" } },
      { id: "t2", key: "co", taxonomy: "tx", name: { es: "Coahuila" } },
    ],
  } as unknown as TaxonomyData);
  // A new element each time, as the router's context would render it again.
  // `hidden`: left for another page, which Next does by hiding it (Activity).
  const tree = (hidden = false) => (
    <QueryClientProvider client={client}>
      <Activity mode={hidden ? "hidden" : "visible"}>
        <RecipesAdmin />
      </Activity>
    </QueryClientProvider>
  );
  nav.search = new URLSearchParams(sp);
  const { rerender } = render(tree());
  /** The address changes to `next` (the router's replace, or another page if `hidden`) and the page renders again. */
  const at = (next: Record<string, string>, hidden = false) => {
    nav.search = new URLSearchParams(next);
    rerender(tree(hidden));
  };
  return { at };
}

/** The text of a row's cell under the column `header`. */
function cell(table: HTMLElement, rowIndex: number, header: string) {
  const headers = within(table).getAllByRole("columnheader");
  const column = headers.findIndex((h) => h.textContent === header);
  expect(column).toBeGreaterThan(-1);
  return within(within(table).getAllByRole("row")[rowIndex]).getAllByRole("cell")[column];
}

describe("RecipesAdmin", () => {
  it("asks the server for the URL's filters and lists every recipe with its stats", async () => {
    renderPage({
      q: "cab",
      estado: "publicada",
      autor: "u2",
      valores: "t1,t2",
      orden: "-views",
      pagina: "2",
    });
    const table = await screen.findByRole("table", { name: es["admin.recipes.title"] });
    expect(Object.fromEntries(listQuery)).toEqual({
      q: "cab",
      status: "published",
      author: "u2",
      terms: "t1,t2",
      sort: "-views",
      page: "2",
    });
    const first = within(table).getAllByRole("row")[1];
    expect(first).toHaveTextContent("Cabrito");
    expect(first).toHaveTextContent("Bety");
    expect(first).toHaveTextContent(es["recipeStatus.published"]);
    expect(first).toHaveTextContent("Nuevo León");
    expect(cell(table, 1, es["admin.col.memories"])).toHaveTextContent("1");
    expect(cell(table, 1, es["admin.col.saves"])).toHaveTextContent("2");
    // The chosen author's name comes from the rows, the URL only has the id.
    expect(screen.getByText("Bety", { selector: "span" })).toBeInTheDocument();
  });

  it("puts filters and sorting in the URL, back on page 1", async () => {
    const user = userEvent.setup();
    renderPage({ pagina: "3" });
    await screen.findByRole("table");
    await user.selectOptions(screen.getByLabelText(es["admin.filter.status"]), "archived");
    expect(replace).toHaveBeenLastCalledWith("/plataforma/administracion/recetas?estado=archivada", {
      scroll: false,
    });
    await user.selectOptions(screen.getByLabelText(es["admin.filter.taxonomy"]), "tx");
    expect(replace).toHaveBeenLastCalledWith("/plataforma/administracion/recetas?taxonomia=tx", {
      scroll: false,
    });
    await user.click(screen.getByRole("button", { name: `Ordenar por ${es["admin.col.views"]}` }));
    expect(replace).toHaveBeenLastCalledWith("/plataforma/administracion/recetas?orden=views", {
      scroll: false,
    });
  });

  it("debounces the search into the URL", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("table");
    await user.type(screen.getByLabelText(es["admin.recipes.search"]), "cabrito");
    expect(replace).not.toHaveBeenCalled();
    await vi.waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/plataforma/administracion/recetas?q=cabrito", { scroll: false }),
    );
  });

  it("follows the address when the router changes it without rendering the page again (arriving by a link)", async () => {
    const { at } = renderPage();
    const table = await screen.findByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    at({ q: "Machacado" });
    await waitFor(() => expect(within(table).getAllByRole("row")).toHaveLength(2));
    expect(listQuery.get("q")).toBe("Machacado");
    expect(screen.getByLabelText(es["admin.recipes.search"])).toHaveValue("Machacado");
  });

  it("empties the search when the address loses it, without putting the old text back", async () => {
    const user = userEvent.setup();
    const { at } = renderPage();
    await screen.findByRole("table");
    await user.type(screen.getByLabelText(es["admin.recipes.search"]), "cab");
    await vi.waitFor(() => expect(replace).toHaveBeenCalledTimes(1));
    at({ q: "cab" });
    at({}); // «Limpiar filtros», or back
    expect(screen.getByLabelText(es["admin.recipes.search"])).toHaveValue("");
    await new Promise((r) => setTimeout(r, 600));
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it("going back to it keeps the search and closes the drawer left open", async () => {
    const user = userEvent.setup();
    const { at } = renderPage({ q: "Cabrito" });
    await user.click(await screen.findByRole("button", { name: "Abrir Cabrito" }));
    await screen.findByRole("dialog");
    at({}, true); // «Abrir en el editor»
    await new Promise((r) => setTimeout(r, 500));
    at({ q: "Cabrito" }); // back
    expect(screen.getByLabelText(es["admin.recipes.search"])).toHaveValue("Cabrito");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 500));
    expect(replace).not.toHaveBeenCalled();
  });

  it("clears the selection when the address changes (another page, filter or order)", async () => {
    const user = userEvent.setup();
    const { at } = renderPage();
    await user.click(await screen.findByRole("checkbox", { name: "Seleccionar Cabrito" }));
    expect(screen.getByRole("region", { name: es["admin.batch.label"] })).toBeInTheDocument();
    at({ orden: "title" });
    expect(screen.queryByRole("region", { name: es["admin.batch.label"] })).not.toBeInTheDocument();
  });

  it("searches only active people for the author filter", async () => {
    const user = userEvent.setup();
    let usersQuery: URLSearchParams | undefined;
    server.use(
      http.get("*/api/sobremesa/admin/users", ({ request }) => {
        usersQuery = new URL(request.url).searchParams;
        return HttpResponse.json({ items: [], page: 1, perPage: 8, totalItems: 0, totalPages: 0 });
      }),
    );
    renderPage();
    await user.type(await screen.findByLabelText(es["admin.filter.author"]), "be");
    expect(await screen.findByText(es["admin.filter.noAuthors"])).toBeInTheDocument();
    expect(usersQuery?.get("q")).toBe("be");
    expect(usersQuery?.get("status")).toBe("active");
  });

  it("selects the whole page, archives it after confirming and lists the ones that failed with the reason", async () => {
    const user = userEvent.setup();
    let body: unknown;
    server.use(
      http.post("*/api/sobremesa/admin/recipes/batch", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ok: ["r1"], failed: [{ id: "r2", error: "Faltan datos: cover." }] });
      }),
    );
    renderPage();
    await screen.findByRole("table");
    expect(screen.queryByRole("region", { name: es["admin.batch.label"] })).not.toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: es["admin.selectPage"] }));
    const bar = screen.getByRole("region", { name: es["admin.batch.label"] });
    expect(bar).toHaveTextContent("2 seleccionadas");
    expect(within(bar).getByRole("button", { name: es["admin.batch.apply"] })).toBeDisabled();
    await user.selectOptions(within(bar).getByLabelText(es["admin.batch.value"]), "archived");
    await user.click(within(bar).getByRole("button", { name: es["admin.batch.apply"] }));
    expect(body).toBeUndefined(); // nothing happens before confirming
    const before = listed;
    await user.click(await screen.findByRole("button", { name: es["admin.batch.confirm"] }));
    const summary = await screen.findByRole("status");
    // The table is asked for again: the rows show what the batch changed.
    await waitFor(() => expect(listed).toBeGreaterThan(before));
    expect(body).toEqual({ ids: ["r1", "r2"], action: "status", value: "archived" });
    expect(summary).toHaveTextContent("1 cambió.");
    expect(summary).toHaveTextContent("Machacado: Faltan datos: cover.");
    // Only the failed one stays selected.
    expect(screen.getByRole("region", { name: es["admin.batch.label"] })).toHaveTextContent("1 seleccionada");
  });

  it("adds a taxonomy value to the selection", async () => {
    const user = userEvent.setup();
    let body: unknown;
    server.use(
      http.post("*/api/sobremesa/admin/recipes/batch", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ok: ["r1"], failed: [] });
      }),
    );
    renderPage();
    await user.click(await screen.findByRole("checkbox", { name: "Seleccionar Cabrito" }));
    const bar = screen.getByRole("region", { name: es["admin.batch.label"] });
    await user.selectOptions(within(bar).getByLabelText(es["admin.batch.action"]), "add_term");
    await user.selectOptions(within(bar).getByLabelText(es["admin.batch.value"]), "t2");
    await user.click(within(bar).getByRole("button", { name: es["admin.batch.apply"] }));
    await user.click(await screen.findByRole("button", { name: es["admin.batch.confirm"] }));
    await screen.findByRole("status");
    expect(body).toEqual({ ids: ["r1"], action: "add_term", value: "t2" });
    expect(screen.queryByRole("region", { name: es["admin.batch.label"] })).not.toBeInTheDocument();
  });

  it("shows the server's error when the whole batch is refused", async () => {
    const user = userEvent.setup();
    server.use(
      http.post("*/api/sobremesa/admin/recipes/batch", () =>
        HttpResponse.json(
          { status: 403, message: "Solo un admin administra las recetas.", data: {} },
          { status: 403 },
        ),
      ),
    );
    renderPage();
    await user.click(await screen.findByRole("checkbox", { name: "Seleccionar Cabrito" }));
    const bar = screen.getByRole("region", { name: es["admin.batch.label"] });
    await user.selectOptions(within(bar).getByLabelText(es["admin.batch.value"]), "draft");
    await user.click(within(bar).getByRole("button", { name: es["admin.batch.apply"] }));
    await user.click(await screen.findByRole("button", { name: es["admin.batch.confirm"] }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Solo un admin administra las recetas.");
  });

  it("opens a recipe in the drawer with its status, stats and links, and the editor's form", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/api/collections/recipes/records/r1", () =>
        HttpResponse.json({
          collectionId: "c",
          collectionName: "recipes",
          id: "r1",
          author: "u2",
          status: "published",
          title: "Cabrito",
          servings: 4,
          terms: [],
          wizard_step: 1,
          updated: "2026-12-01 10:00:00.000Z",
        } as unknown as Recipe),
      ),
    );
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Abrir Cabrito" }));
    const drawer = await screen.findByRole("dialog");
    expect(within(drawer).getByRole("heading", { name: "Cabrito" })).toBeInTheDocument();
    await waitFor(() => expect(drawer).toContainElement(document.activeElement as HTMLElement));
    expect(within(drawer).getByRole("link", { name: es["admin.recipe.public"] })).toHaveAttribute(
      "href",
      "/recetas/r1",
    );
    expect(within(drawer).getByRole("link", { name: es["admin.recipe.editor"] })).toHaveAttribute(
      "href",
      "/plataforma/recetas/r1/editar",
    );
    expect(within(drawer).getByText(es["admin.col.views"]).nextSibling).toHaveTextContent("7");
    // Published, yet editable: an admin edits any status from here, and nothing here moves it out of the site.
    expect(await within(drawer).findByDisplayValue("Cabrito")).toBeEnabled();
    expect(within(drawer).queryByText(es["recipeForm.readOnlyBody.published"])).not.toBeInTheDocument();
    expect(within(drawer).queryByRole("button", { name: es["myRecipes.unpublish"] })).not.toBeInTheDocument();
    // One column, no steps: the drawer's title is its only heading, and one «Guardar» for every field.
    expect(within(drawer).getAllByRole("heading")).toHaveLength(1);
    expect(within(drawer).queryByRole("list", { name: es["recipeForm.steps"] })).not.toBeInTheDocument();
    expect(within(drawer).queryByRole("button", { name: es["recipeForm.next"] })).not.toBeInTheDocument();
    expect(within(drawer).getByLabelText(es["recipeForm.slug"])).toHaveValue("");
    expect(within(drawer).getByLabelText(es["recipeForm.memory"])).toBeEnabled();
    expect(within(drawer).getByRole("button", { name: es["recipeForm.save"] })).toBeInTheDocument();
  });

  it("offers no «Borrador» in the status filter: by default, those in review and published; archived on demand", async () => {
    renderPage();
    await screen.findByRole("table");
    const filter = screen.getByLabelText(es["admin.filter.status"]);
    const options = within(filter).getAllByRole("option");
    expect(options.map((o) => (o as HTMLOptionElement).value)).toEqual([
      "",
      "in_review",
      "published",
      "archived",
    ]);
    expect(options[0]).toHaveTextContent(es["admin.filter.defaultStatus"]);
    expect(within(filter).queryByText(es["recipeStatus.draft"])).not.toBeInTheDocument();
    expect(listQuery.get("status") ?? "").toBe("");
  });

  it("reads an old «estado=borrador» as no filter and never asks the server for drafts", async () => {
    renderPage({ estado: "borrador", q: "cab" });
    await screen.findByRole("table");
    expect(listQuery.get("q")).toBe("cab");
    expect(listQuery.get("status") ?? "").toBe("");
    expect(screen.getByLabelText(es["admin.filter.status"])).toHaveValue("");
  });

  it("says in the batch's confirmation that a recipe sent back to draft leaves the table", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("checkbox", { name: "Seleccionar Cabrito" }));
    const bar = screen.getByRole("region", { name: es["admin.batch.label"] });
    await user.selectOptions(within(bar).getByLabelText(es["admin.batch.value"]), "draft");
    await user.click(within(bar).getByRole("button", { name: es["admin.batch.apply"] }));
    expect(await screen.findByRole("alertdialog")).toHaveTextContent(es["admin.batch.toDraft"]);
  });

  it("asks before dropping unsaved changes of the drawer, and closes at once without them; the focus goes back to «Abrir»", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/api/collections/recipes/records/r1", () =>
        HttpResponse.json({
          collectionId: "c",
          collectionName: "recipes",
          id: "r1",
          author: "u2",
          status: "published",
          slug: "cabrito",
          title: "Cabrito",
          servings: 4,
          terms: [],
          wizard_step: 1,
          updated: "2026-12-01 10:00:00.000Z",
        } as unknown as Recipe),
      ),
    );
    renderPage();
    const opener = await screen.findByRole("button", { name: "Abrir Cabrito" });
    const open = async () => {
      await user.click(opener);
      return within(await screen.findByRole("dialog")).findByLabelText(es["recipeForm.title"]);
    };
    const closed = async () => {
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      // The very same button: opening the drawer must not render the table's columns again.
      expect(opener).toBeInTheDocument();
      await waitFor(() => expect(opener).toHaveFocus());
    };
    // Untouched: closes without asking.
    await open();
    await user.keyboard("{Escape}");
    await closed();

    const title = await open();
    await user.type(title, " al pastor");
    await user.keyboard("{Escape}");
    const ask = await screen.findByRole("alertdialog");
    expect(ask).toHaveTextContent(es["admin.discardBody"]);
    // The drawer stays open for real (vaul didn't start closing and give the page its pointer back).
    expect(document.body.style.pointerEvents).not.toBe("auto");
    expect(document.querySelector("[data-vaul-drawer]")).toHaveAttribute("data-state", "open");
    await user.click(within(ask).getByRole("button", { name: es["admin.keepEditing"] }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(title).toHaveValue("Cabrito al pastor");
    await waitFor(() => expect(title).toHaveFocus());

    // A click outside asks too.
    const overlay = document.querySelector("[data-vaul-overlay]") as Element;
    fireEvent.pointerDown(overlay, { pointerType: "mouse", button: 0 });
    fireEvent.click(overlay);
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: es["admin.discard"] }),
    );
    await closed();
    // Opened again, it starts clean: closing doesn't ask.
    await open();
    await user.keyboard("{Escape}");
    await closed();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});
