import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RecipeStatus } from "@sobremesa/shared";
import { Toaster } from "@/components/ui/sonner";
import { pb } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import { type ContentKind, MEMORIES, RECIPES } from "../kinds";
import type { ListState } from "../params";
import { MyListView } from "./MyListView";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
// jsdom has no EventSource for PocketBase realtime: keep the callback to play an event by hand.
let liveChange: (() => void) | undefined;
vi.mock("@/lib/live", () => ({
  useLive: (_: unknown, onChange: () => void) => void (liveChange = onChange),
}));

const list = "*/api/collections/recipes/records";
const recipe = (id: string, status: RecipeStatus, extra = {}) => ({
  id,
  collectionId: "c1",
  collectionName: "recipes",
  title: `Receta ${id}`,
  slug: status === "published" ? `receta-${id}` : "",
  cover: "",
  status,
  review_note: "",
  updated: "2026-11-07 10:00:00.000Z",
  ...extra,
});
const page = (items: unknown[], totalPages = 1) =>
  HttpResponse.json({ page: 1, perPage: 25, totalItems: items.length, totalPages, items });

function renderView(state: ListState = { q: "", status: "", page: 1 }, kind: ContentKind = RECIPES) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MyListView kind={kind} state={state} />
      <Toaster />
    </QueryClientProvider>,
  );
}

const actionsGroup = (title: string) =>
  screen.getByRole("group", { name: es["myRecipes.actions"].replace("{title}", title) });
const actionsOf = (title: string) => within(actionsGroup(title));

beforeEach(() => signInAs({ id: "u1", name: "Ana", role: "author" }));
afterEach(() => act(() => pb().authStore.clear()));

describe("MyListView", () => {
  it("lists the person's recipes with their status and the actions of each status", async () => {
    server.use(
      http.get(list, () =>
        page([
          recipe("a", "draft", { review_note: "Falta la foto." }),
          recipe("b", "in_review"),
          recipe("c", "published"),
          recipe("d", "archived"),
        ]),
      ),
    );
    renderView();
    expect(await screen.findByRole("heading", { name: "Receta a" })).toBeInTheDocument();
    expect(
      screen.getByText(es["recipeStatus.in_review"], { selector: "[data-slot=badge]" }),
    ).toBeInTheDocument();
    expect(screen.getByText(es["myRecipes.reviewNote"])).toBeInTheDocument();
    expect(screen.getByText("Falta la foto.")).toBeInTheDocument();

    const names = (title: string) =>
      [...actionsGroup(title).querySelectorAll("a, button")].map((el) => [
        el.textContent,
        el.getAttribute("href"),
      ]);
    expect(names("Receta a")).toEqual([
      [es["myRecipes.edit"], "/plataforma/recetas/a/editar"],
      [es["myRecipes.archive"], null],
    ]);
    expect(names("Receta b")).toEqual([
      [es["myRecipes.view"], "/plataforma/recetas/b/editar"],
      [es["myRecipes.withdraw"], null],
    ]);
    expect(names("Receta c")).toEqual([
      [es["myRecipes.viewOnSite"], "/recetas/receta-c"],
      [es["myRecipes.unpublish"], null],
    ]);
    expect(names("Receta d")).toEqual([[es["myRecipes.restore"], null]]);
  });

  it("archives a draft right away and confirms with a toast", async () => {
    let body: unknown;
    server.use(
      http.get(list, () => page([recipe("a", "draft")])),
      http.patch(`${list}/a`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(recipe("a", "archived"));
      }),
    );
    renderView();
    await screen.findByRole("heading", { name: "Receta a" });
    await userEvent.click(actionsOf("Receta a").getByRole("button", { name: es["myRecipes.archive"] }));
    expect(await screen.findByText(/«Receta a» ahora está en: Archivada/)).toBeInTheDocument();
    expect(body).toEqual({ status: "archived" });
  });

  it("asks before unpublishing, warning that the recipe leaves the site", async () => {
    const bodies: unknown[] = [];
    server.use(
      http.get(list, () => page([recipe("c", "published")])),
      http.patch(`${list}/c`, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(recipe("c", "draft"));
      }),
    );
    renderView();
    await screen.findByRole("heading", { name: "Receta c" });
    await userEvent.click(actionsOf("Receta c").getByRole("button", { name: es["myRecipes.unpublish"] }));
    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveTextContent(es["myRecipes.unpublishBody"]);
    await userEvent.click(within(dialog).getByRole("button", { name: es["myRecipes.cancel"] }));
    expect(bodies).toEqual([]);

    await userEvent.click(actionsOf("Receta c").getByRole("button", { name: es["myRecipes.unpublish"] }));
    await userEvent.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: es["myRecipes.unpublishConfirm"] }),
    );
    expect(await screen.findByText(/«Receta c» ahora está en: Borrador/)).toBeInTheDocument();
    expect(bodies).toEqual([{ status: "draft" }]);
  });

  it("shows the server's message when it refuses a move", async () => {
    server.use(
      http.get(list, () => page([recipe("b", "in_review")])),
      http.patch(`${list}/b`, () =>
        HttpResponse.json({ status: 403, message: "Transición no permitida.", data: {} }, { status: 403 }),
      ),
    );
    renderView();
    await screen.findByRole("heading", { name: "Receta b" });
    await userEvent.click(actionsOf("Receta b").getByRole("button", { name: es["myRecipes.withdraw"] }));
    expect(
      await screen.findByText(es["myRecipes.changeError"].replace("{title}", "Receta b")),
    ).toBeInTheDocument();
    expect(screen.getByText("Transición no permitida.")).toBeInTheDocument();
  });

  it("invites to add the first recipe when there are none", async () => {
    server.use(http.get(list, () => page([])));
    renderView();
    expect(await screen.findByText(es["myRecipes.empty"])).toBeInTheDocument();
    const adds = screen.getAllByRole("link", { name: es["myRecipes.add"] });
    expect(adds).toHaveLength(2); // the toolbar's and the empty state's
    adds.forEach((a) => expect(a).toHaveAttribute("href", "/plataforma/recetas/new"));
  });

  it("says nothing matches when a search or status leaves the list empty", async () => {
    server.use(http.get(list, () => page([])));
    renderView({ q: "zzz", status: "", page: 1 });
    expect(await screen.findByText(es["myRecipes.emptyFiltered"])).toBeInTheDocument();
    expect(screen.queryByText(es["myRecipes.empty"])).not.toBeInTheDocument();
  });

  it("refetches when a recipe changes elsewhere (realtime)", async () => {
    let calls = 0;
    server.use(
      http.get(list, () => {
        calls++;
        return page([recipe("a", calls > 1 ? "in_review" : "draft")]);
      }),
    );
    renderView();
    expect(
      await screen.findByText(es["recipeStatus.draft"], { selector: "[data-slot=badge]" }),
    ).toBeInTheDocument();
    act(() => {
      liveChange?.();
    });
    expect(
      await screen.findByText(es["recipeStatus.in_review"], { selector: "[data-slot=badge]" }),
    ).toBeInTheDocument();
  });

  it("lists memories from notes, with their own links and texts", async () => {
    server.use(
      http.get("*/api/collections/notes/records", () =>
        page([
          { ...recipe("m", "draft"), collectionName: "notes", title: "Memoria m" },
          { ...recipe("p", "published"), collectionName: "notes", title: "Memoria p", slug: "memoria-p" },
        ]),
      ),
    );
    renderView({ q: "", status: "", page: 1 }, MEMORIES);
    await screen.findByRole("heading", { name: "Memoria m" });
    expect(actionsOf("Memoria m").getByRole("link", { name: es["myRecipes.edit"] })).toHaveAttribute(
      "href",
      "/plataforma/memorias/m/editar",
    );
    expect(actionsOf("Memoria p").getByRole("link", { name: es["myRecipes.viewOnSite"] })).toHaveAttribute(
      "href",
      "/memorias/memoria-p",
    );
    expect(screen.getByRole("link", { name: es["myMemories.add"] })).toHaveAttribute(
      "href",
      "/plataforma/memorias/new",
    );
    await userEvent.click(actionsOf("Memoria p").getByRole("button", { name: es["myRecipes.unpublish"] }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent(es["myMemories.unpublishBody"]);
  });

  it("pages through the list keeping the search and status in the URL", async () => {
    server.use(http.get(list, () => page([recipe("a", "draft")], 3)));
    renderView({ q: "pan", status: "draft", page: 2 });
    const nav = await screen.findByRole("navigation", { name: es["myRecipes.pagination"] });
    expect(nav).toHaveTextContent("Página 2 de 3");
    expect(within(nav).getByRole("link", { name: es["recipes.previous"] })).toHaveAttribute(
      "href",
      "/plataforma/recetas?q=pan&estado=borrador",
    );
    expect(within(nav).getByRole("link", { name: es["recipes.next"] })).toHaveAttribute(
      "href",
      "/plataforma/recetas?q=pan&estado=borrador&pagina=3",
    );
  });
});
