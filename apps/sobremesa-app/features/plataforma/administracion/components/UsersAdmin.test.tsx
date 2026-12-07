import { Activity } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pb } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import type { AdminUser } from "../queries";
import { UsersAdmin } from "./UsersAdmin";

// /plataforma/administracion/usuarios (PRD-25): filters in the URL, the drawer (role, suspend) and the batches.
// One router for every render, as Next's: the table's columns (and the row that opened the drawer) stay the same.
const { replace, nav } = vi.hoisted(() => {
  const replace = vi.fn();
  return { replace, nav: { router: { replace }, search: new URLSearchParams() } };
});
vi.mock("next/navigation", () => ({ useRouter: () => nav.router, useSearchParams: () => nav.search }));

const person = (id: string, name: string, extra: Partial<AdminUser> = {}): AdminUser => ({
  id,
  name,
  email: `${id}@correo.mx`,
  avatar: "",
  role: "author",
  suspended: false,
  deleted: false,
  verified: true,
  created: "2026-11-02 15:04:05.000Z",
  recipes: 2,
  memories: 1,
  ...extra,
});
let listQuery: URLSearchParams;

beforeEach(() => {
  replace.mockClear();
  signInAs({ id: "u1", name: "Ana", role: "admin" });
  server.use(
    http.get("*/api/sobremesa/admin/users", ({ request }) => {
      listQuery = new URL(request.url).searchParams;
      const items = [person("u1", "Ana", { role: "admin" }), person("u2", "Bety", { suspended: true })];
      return HttpResponse.json({ items, page: 1, perPage: 25, totalItems: 2, totalPages: 1 });
    }),
  );
});
afterEach(() => act(() => pb().authStore.clear()));

function renderPage(sp: Record<string, string> = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  // Next hides a page it leaves (Activity) and shows it again on going back.
  const tree = (hidden = false) => (
    <QueryClientProvider client={client}>
      <Activity mode={hidden ? "hidden" : "visible"}>
        <UsersAdmin />
      </Activity>
    </QueryClientProvider>
  );
  nav.search = new URLSearchParams(sp);
  const { rerender } = render(tree());
  /** Leaves for a page at `other` (hidden, seeing its URL), then comes back to `sp`. */
  const leaveAndBack = async (other: Record<string, string>) => {
    nav.search = new URLSearchParams(other);
    rerender(tree(true));
    await new Promise((r) => setTimeout(r, 500));
    nav.search = new URLSearchParams(sp);
    rerender(tree());
  };
  return { leaveAndBack };
}

const patchUser = (status = 200, response: object = {}) => {
  const bodies: unknown[] = [];
  server.use(
    http.patch("*/api/collections/users/records/:id", async ({ request, params }) => {
      bodies.push({ id: params.id, ...((await request.json()) as object) });
      return HttpResponse.json(response, { status });
    }),
  );
  return bodies;
};

describe("UsersAdmin", () => {
  it("asks the server for the URL's filters and lists each person with their state and counts", async () => {
    const user = userEvent.setup();
    renderPage({ q: "be", rol: "author", estado: "suspendida", orden: "-created" });
    const table = await screen.findByRole("table", { name: es["admin.users.title"] });
    expect(Object.fromEntries(listQuery)).toMatchObject({
      q: "be",
      role: "author",
      status: "suspended",
      sort: "-created",
    });
    const bety = within(table).getAllByRole("row")[2];
    expect(bety).toHaveTextContent("u2@correo.mx");
    expect(bety).toHaveTextContent(es["admin.userStatus.suspended"]);
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((h) => h.textContent);
    const cells = within(bety).getAllByRole("cell");
    expect(cells[headers.indexOf(es["admin.col.recipes"])]).toHaveTextContent("2");
    expect(cells[headers.indexOf(es["admin.col.memories"])]).toHaveTextContent("1");
    await user.selectOptions(screen.getByLabelText(es["admin.filter.role"]), "editor");
    expect(replace).toHaveBeenLastCalledWith(
      "/plataforma/administracion/usuarios?q=be&rol=editor&estado=suspendida&orden=-created",
      { scroll: false },
    );
  });

  it("moves the focus into the drawer when it opens and back to its button when it closes", async () => {
    const user = userEvent.setup();
    renderPage();
    const open = await screen.findByRole("button", { name: "Abrir Ana" });
    await user.click(open);
    const drawer = await screen.findByRole("dialog");
    await waitFor(() => expect(drawer).toContainElement(document.activeElement as HTMLElement));
    await user.click(within(drawer).getByRole("button", { name: es["admin.close"] }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(open).toHaveFocus();
  });

  it("going back keeps the search and closes the drawer left open", async () => {
    const user = userEvent.setup();
    const { leaveAndBack } = renderPage({ q: "Beto" });
    await user.click(await screen.findByRole("button", { name: "Abrir Bety" }));
    await screen.findByRole("dialog");
    await leaveAndBack({ autor: "u2" }); // «Ver sus recetas», then back
    expect(screen.getByLabelText(es["admin.users.search"])).toHaveValue("Beto");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 500));
    expect(replace).not.toHaveBeenCalled();
    expect(listQuery.get("q")).toBe("Beto");
  });

  it("suspends a person from the drawer only after confirming", async () => {
    const user = userEvent.setup();
    const bodies = patchUser();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Abrir Ana" }));
    const drawer = await screen.findByRole("dialog");
    expect(within(drawer).getByRole("link", { name: es["admin.user.recipes"] })).toHaveAttribute(
      "href",
      "/plataforma/administracion/recetas?autor=u1",
    );
    expect(within(drawer).getByRole("link", { name: es["admin.user.profile"] })).toHaveAttribute(
      "href",
      "/perfil/u1",
    );
    await user.click(within(drawer).getByRole("button", { name: es["admin.user.suspend"] }));
    expect(bodies).toEqual([]);
    const confirm = await screen.findByRole("alertdialog");
    await user.click(within(confirm).getByRole("button", { name: es["admin.user.suspend"] }));
    await vi.waitFor(() => expect(bodies).toEqual([{ id: "u1", suspended: true }]));
  });

  it("shows the server's 400 when the admin tries to suspend themself", async () => {
    const user = userEvent.setup();
    patchUser(400, {
      status: 400,
      message: "Failed to update record.",
      data: { suspended: { code: "validation", message: "No puedes suspender tu propia cuenta." } },
    });
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Abrir Ana" }));
    const drawer = await screen.findByRole("dialog");
    await user.click(within(drawer).getByRole("button", { name: es["admin.user.suspend"] }));
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: es["admin.user.suspend"] }),
    );
    expect(await within(await screen.findByRole("dialog")).findByRole("alert")).toHaveTextContent(
      "No puedes suspender tu propia cuenta.",
    );
  });

  it("reactivates a suspended person and changes a role", async () => {
    const user = userEvent.setup();
    const bodies = patchUser();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Abrir Bety" }));
    const drawer = await screen.findByRole("dialog");
    const save = within(drawer).getByRole("button", { name: es["admin.user.saveRole"] });
    expect(save).toBeDisabled();
    await user.selectOptions(within(drawer).getByLabelText(es["admin.col.role"]), "editor");
    await user.click(save);
    await user.click(within(drawer).getByRole("button", { name: es["admin.user.unsuspend"] }));
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: es["admin.user.unsuspend"],
      }),
    );
    await vi.waitFor(() =>
      expect(bodies).toEqual([
        { id: "u2", role: "editor" },
        { id: "u2", suspended: false },
      ]),
    );
  });

  it("changes the role of the selection and lists the ones the server refused", async () => {
    const user = userEvent.setup();
    let body: unknown;
    server.use(
      http.post("*/api/sobremesa/admin/users/batch", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({
          ok: ["u2"],
          failed: [{ id: "u1", error: "No puedes quitarte el rol de admin." }],
        });
      }),
    );
    renderPage();
    await user.click(await screen.findByRole("checkbox", { name: es["admin.selectPage"] }));
    const bar = screen.getByRole("region", { name: es["admin.batch.label"] });
    await user.selectOptions(within(bar).getByLabelText(es["admin.col.role"]), "reader");
    await user.click(within(bar).getByRole("button", { name: es["admin.batch.apply"] }));
    await user.click(await screen.findByRole("button", { name: es["admin.batch.confirm"] }));
    expect(await screen.findByRole("status")).toHaveTextContent("Ana: No puedes quitarte el rol de admin.");
    expect(body).toEqual({ ids: ["u1", "u2"], action: "role", value: "reader" });
  });

  it("suspends the selection without a value", async () => {
    const user = userEvent.setup();
    let body: unknown;
    server.use(
      http.post("*/api/sobremesa/admin/users/batch", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ok: ["u2"], failed: [] });
      }),
    );
    renderPage();
    await user.click(await screen.findByRole("checkbox", { name: "Seleccionar Bety" }));
    const bar = screen.getByRole("region", { name: es["admin.batch.label"] });
    await user.selectOptions(within(bar).getByLabelText(es["admin.batch.action"]), "suspend");
    await user.click(within(bar).getByRole("button", { name: es["admin.batch.apply"] }));
    await user.click(await screen.findByRole("button", { name: es["admin.batch.confirm"] }));
    await screen.findByRole("status");
    expect(body).toEqual({ ids: ["u2"], action: "suspend" });
  });
});
