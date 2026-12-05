import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pb } from "@/lib/pb";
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

  it("greets an author by name with their recipes, memories, saved, profile and settings, and no moderation", async () => {
    signInAs({ id: "u1", name: "Dayla", role: "author" });
    renderMenu();
    expect(screen.queryByRole("link", { name: es["nav.signIn"] })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: es["account.menu"] }));
    const menu = screen.getByRole("dialog", { name: es["account.menu"] });
    expect(within(menu).getByText(es["account.welcome"])).toBeInTheDocument();
    expect(within(menu).getByText("Dayla")).toBeInTheDocument();
    const options = within(menu)
      .getAllByRole("link")
      .map((a) => [a.textContent, a.getAttribute("href")]);
    expect(options).toEqual([
      [es["account.recipes"], "/plataforma/recetas"],
      [es["account.memories"], "/plataforma/memorias"],
      [es["account.saved"], "/plataforma/guardados"],
      [es["account.profile"], "/cuenta/perfil"],
      [es["account.settings"], "/cuenta/configuracion"],
    ]);
    expect(within(menu).getByRole("button", { name: es["account.signOut"] })).toBeInTheDocument();
    expect(within(menu).queryByText(/Mis eventos|Calendario/)).not.toBeInTheDocument();
  });

  it.each(["editor", "admin"] as const)("offers moderation to an %s", async (role) => {
    signInAs({ id: "u1", name: "Dayla", role });
    renderMenu();
    await userEvent.click(screen.getByRole("button", { name: es["account.menu"] }));
    const menu = screen.getByRole("dialog", { name: es["account.menu"] });
    expect(within(menu).getByRole("link", { name: es["account.moderation"] })).toHaveAttribute(
      "href",
      "/plataforma/moderacion",
    );
    expect(within(menu).getByRole("link", { name: es["account.recipes"] })).toBeInTheDocument();
  });

  it("offers a reader their memories and saved things, and no moderation", async () => {
    signInAs({ id: "u1", name: "Dayla", role: "reader" });
    renderMenu();
    await userEvent.click(screen.getByRole("button", { name: es["account.menu"] }));
    const menu = screen.getByRole("dialog", { name: es["account.menu"] });
    expect(within(menu).getByRole("link", { name: es["account.memories"] })).toHaveAttribute(
      "href",
      "/plataforma/memorias",
    );
    expect(within(menu).getByRole("link", { name: es["account.saved"] })).toHaveAttribute(
      "href",
      "/plataforma/guardados",
    );
    expect(within(menu).queryByRole("link", { name: es["account.moderation"] })).not.toBeInTheDocument();
  });

  it("offers the home's hero (Portada) to an admin only", async () => {
    signInAs({ id: "u1", name: "Dayla", role: "admin" });
    renderMenu();
    await userEvent.click(screen.getByRole("button", { name: es["account.menu"] }));
    const menu = screen.getByRole("dialog", { name: es["account.menu"] });
    expect(within(menu).getByRole("link", { name: es["account.heroSlides"] })).toHaveAttribute(
      "href",
      "/plataforma/portada",
    );
  });

  it("offers the frequently asked questions to an admin only", async () => {
    signInAs({ id: "u1", name: "Dayla", role: "admin" });
    renderMenu();
    await userEvent.click(screen.getByRole("button", { name: es["account.menu"] }));
    const menu = screen.getByRole("dialog", { name: es["account.menu"] });
    expect(within(menu).getByRole("link", { name: es["account.faqs"] })).toHaveAttribute(
      "href",
      "/plataforma/preguntas",
    );
  });

  it("offers the legal pages to an admin only", async () => {
    signInAs({ id: "u1", name: "Dayla", role: "admin" });
    renderMenu();
    await userEvent.click(screen.getByRole("button", { name: es["account.menu"] }));
    const menu = screen.getByRole("dialog", { name: es["account.menu"] });
    expect(within(menu).getByRole("link", { name: es["account.legal"] })).toHaveAttribute(
      "href",
      "/plataforma/legales",
    );
  });

  it("offers the taxonomy to an admin only", async () => {
    signInAs({ id: "u1", name: "Dayla", role: "admin" });
    renderMenu();
    await userEvent.click(screen.getByRole("button", { name: es["account.menu"] }));
    const menu = screen.getByRole("dialog", { name: es["account.menu"] });
    expect(within(menu).getByRole("link", { name: es["account.taxonomy"] })).toHaveAttribute(
      "href",
      "/plataforma/taxonomia",
    );
  });

  it("offers the mails (Correos) to an admin only", async () => {
    signInAs({ id: "u1", name: "Dayla", role: "admin" });
    renderMenu();
    await userEvent.click(screen.getByRole("button", { name: es["account.menu"] }));
    const menu = screen.getByRole("dialog", { name: es["account.menu"] });
    expect(within(menu).getByRole("link", { name: es["account.mail"] })).toHaveAttribute(
      "href",
      "/plataforma/correos",
    );
  });

  it.each(["reader", "author", "editor"] as const)(
    "offers no Portada, Preguntas frecuentes nor Correos to an %s",
    async (role) => {
      signInAs({ id: "u1", name: "Dayla", role });
      renderMenu();
      await userEvent.click(screen.getByRole("button", { name: es["account.menu"] }));
      const menu = screen.getByRole("dialog", { name: es["account.menu"] });
      expect(within(menu).queryByRole("link", { name: es["account.heroSlides"] })).not.toBeInTheDocument();
      expect(within(menu).queryByRole("link", { name: es["account.faqs"] })).not.toBeInTheDocument();
      expect(within(menu).queryByRole("link", { name: es["account.legal"] })).not.toBeInTheDocument();
      expect(within(menu).queryByRole("link", { name: es["account.taxonomy"] })).not.toBeInTheDocument();
      expect(within(menu).queryByRole("link", { name: es["account.mail"] })).not.toBeInTheDocument();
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
