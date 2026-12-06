import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pb } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import { AccountMenu } from "./AccountMenu";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

function renderMenu(queryClient = new QueryClient()) {
  render(
    <QueryClientProvider client={queryClient}>
      <AccountMenu />
    </QueryClientProvider>,
  );
  return queryClient;
}

afterEach(() => {
  act(() => pb().authStore.clear());
  push.mockReset();
});

describe("AccountMenu", () => {
  it("offers «Entrar» to visitors as an icon only: the text is for screen readers at every width", () => {
    renderMenu();
    const link = screen.getByRole("link", { name: es["nav.signIn"] });
    expect(link).toHaveAttribute("href", "/entrar");
    const label = within(link).getByText(es["nav.signIn"]);
    expect(label).toHaveClass("sr-only");
    expect(label.className).not.toMatch(/not-sr-only/);
    expect(screen.queryByRole("button", { name: es["account.menu"] })).not.toBeInTheDocument();
  });

  async function openMenu() {
    await userEvent.click(screen.getByRole("button", { name: es["account.menu"] }));
    return screen.getByRole("dialog", { name: es["account.menu"] });
  }

  const links = (menu: HTMLElement) =>
    within(menu)
      .getAllByRole("link")
      .map((a) => [a.textContent, a.getAttribute("href")]);

  const own = [
    [es["account.profile"], "/cuenta/perfil"],
    [es["account.recipes"], "/plataforma/recetas"],
    [es["account.memories"], "/plataforma/memorias"],
    [es["account.saved"], "/plataforma/guardados"],
  ];

  it.each(["reader", "author"] as const)(
    "greets a contributor (%s) by first name with exactly their four pages and Cerrar sesión",
    async (role) => {
      signInAs({ id: "u1", name: "Marcela Garza", role });
      renderMenu();
      expect(screen.queryByRole("link", { name: es["nav.signIn"] })).not.toBeInTheDocument();

      const menu = await openMenu();
      expect(within(menu).getByText("¡Hola, Marcela!")).toBeInTheDocument();
      expect(links(menu)).toEqual(own);
      expect(
        within(menu)
          .getAllByRole("button")
          .map((b) => b.textContent),
      ).toEqual([es["account.signOut"], es["ui.close"]]);
      expect(within(menu).queryByText(es["account.admin"])).not.toBeInTheDocument();
    },
  );

  it("says just «¡Hola!» to someone without a name", async () => {
    signInAs({ id: "u1", name: " ", role: "author" });
    renderMenu();
    const menu = await openMenu();
    expect(within(menu).getByText(es["account.greetingNoName"])).toBeInTheDocument();
  });

  it.each(["editor", "admin"] as const)(
    "adds the Administración group, Moderación and Configuración (the index), for an %s",
    async (role) => {
      signInAs({ id: "u1", name: "Dayla", role });
      renderMenu();
      const menu = await openMenu();
      expect(links(menu)).toEqual([
        ...own,
        [es["account.moderation"], "/plataforma/moderacion"],
        [es["account.configuration"], "/plataforma/configuracion"],
      ]);
      const group = within(menu).getByRole("list", { name: es["account.admin"] });
      expect(within(group).getAllByRole("link")).toHaveLength(2);
    },
  );

  it.each(["author", "reader"] as const)(
    "takes Moderación and Configuración away from an admin made %s while signed in (#139)",
    async (role) => {
      signInAs({ id: "u1", name: "Dayla", role: "admin" });
      renderMenu();
      server.use(
        http.post("*/api/collections/users/auth-refresh", () =>
          HttpResponse.json({ token: pb().authStore.token, record: { ...pb().authStore.record, role } }),
        ),
      );
      act(() => {
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await waitFor(() => expect(pb().authStore.record?.role).toBe(role));
      const menu = await openMenu();
      expect(links(menu)).toEqual(own);
      expect(within(menu).queryByText(es["account.admin"])).not.toBeInTheDocument();
    },
  );

  it.each(["reader", "author", "editor", "admin"] as const)(
    "shows an %s no admin page in the menu (they live in Configuración) nor the account settings",
    async (role) => {
      signInAs({ id: "u1", name: "Dayla", role });
      renderMenu();
      const hrefs = links(await openMenu()).map(([, href]) => href);
      for (const page of ["portada", "preguntas", "legales", "taxonomia", "correos"])
        expect(hrefs).not.toContain(`/plataforma/${page}`);
      expect(hrefs).not.toContain("/cuenta/configuracion");
    },
  );

  it("opens a side sheet at every width: one trigger, never a dropdown menu", async () => {
    signInAs({ id: "u1", name: "Dayla" });
    renderMenu();
    const trigger = screen.getByRole("button", { name: es["account.menu"] });
    expect(trigger).not.toHaveClass("md:hidden");
    await userEvent.click(trigger);
    expect(screen.getByRole("dialog", { name: es["account.menu"] })).toBeInTheDocument();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("signs out: forgets the session, empties the cache, goes home and shows «Entrar» again", async () => {
    signInAs({ id: "u1", name: "Dayla" });
    const queryClient = renderMenu();
    queryClient.setQueryData(["users", "u1"], { bio: "privada" });
    await userEvent.click(screen.getByRole("button", { name: es["account.menu"] }));
    await userEvent.click(screen.getByRole("button", { name: es["account.signOut"] }));

    expect(pb().authStore.isValid).toBe(false);
    expect(queryClient.getQueryData(["users", "u1"])).toBeUndefined();
    expect(push).toHaveBeenCalledWith("/");
    expect(screen.getByRole("link", { name: es["nav.signIn"] })).toBeInTheDocument();
  });
});
