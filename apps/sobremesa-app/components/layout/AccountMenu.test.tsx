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
  it("offers «Entrar» to visitors", () => {
    renderMenu();
    expect(screen.getByRole("link", { name: es["nav.signIn"] })).toHaveAttribute("href", "/entrar");
    expect(screen.queryByRole("button", { name: es["account.menu"] })).not.toBeInTheDocument();
  });

  it("greets a signed-in person by name with their three options, and no out-of-scope ones", async () => {
    signInAs({ id: "u1", name: "Dayla" });
    renderMenu();
    expect(screen.queryByRole("link", { name: es["nav.signIn"] })).not.toBeInTheDocument();

    // The phone sheet (the desktop dropdown has the same options; Radix menus need real pointer events).
    const [, sheetTrigger] = screen.getAllByRole("button", { name: es["account.menu"] });
    await userEvent.click(sheetTrigger!);
    const menu = screen.getByRole("dialog", { name: es["account.menu"] });
    expect(within(menu).getByText(es["account.welcome"])).toBeInTheDocument();
    expect(within(menu).getByText("Dayla")).toBeInTheDocument();
    expect(within(menu).getByRole("link", { name: es["account.profile"] })).toHaveAttribute(
      "href",
      "/cuenta/perfil",
    );
    expect(within(menu).getByRole("link", { name: es["account.settings"] })).toHaveAttribute(
      "href",
      "/cuenta/configuracion",
    );
    expect(within(menu).getByRole("button", { name: es["account.signOut"] })).toBeInTheDocument();
    expect(within(menu).queryByText(/Mis eventos|Calendario/)).not.toBeInTheDocument();
  });

  it("opens the same options in the desktop dropdown", async () => {
    signInAs({ id: "u1", name: "Dayla" });
    renderMenu();
    const [dropdownTrigger] = screen.getAllByRole("button", { name: es["account.menu"] });
    dropdownTrigger!.focus();
    await userEvent.keyboard("{Enter}");
    const menu = screen.getByRole("menu");
    expect(within(menu).getByText(es["account.welcome"])).toBeInTheDocument();
    expect(within(menu).getByText("Dayla")).toBeInTheDocument();
    expect(
      within(menu)
        .getAllByRole("menuitem")
        .map((i) => i.textContent),
    ).toEqual([es["account.profile"], es["account.settings"], es["account.signOut"]]);
  });

  it("signs out: forgets the session, empties the cache, goes home and shows «Entrar» again", async () => {
    signInAs({ id: "u1", name: "Dayla" });
    const queryClient = renderMenu();
    queryClient.setQueryData(["users", "u1"], { bio: "privada" });
    const [, sheetTrigger] = screen.getAllByRole("button", { name: es["account.menu"] });
    await userEvent.click(sheetTrigger!);
    await userEvent.click(screen.getByRole("button", { name: es["account.signOut"] }));

    expect(pb().authStore.isValid).toBe(false);
    expect(queryClient.getQueryData(["users", "u1"])).toBeUndefined();
    expect(push).toHaveBeenCalledWith("/");
    expect(screen.getByRole("link", { name: es["nav.signIn"] })).toBeInTheDocument();
  });
});
