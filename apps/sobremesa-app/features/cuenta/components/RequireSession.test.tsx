import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pb } from "@/lib/pb";
import { signInAs } from "@/lib/test/session";
import { RequireSession } from "./RequireSession";

const replace = vi.fn();
let pathname = "/plataforma/recetas";
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }), usePathname: () => pathname }));

afterEach(() => {
  act(() => pb().authStore.clear());
  replace.mockReset();
});

describe("RequireSession", () => {
  it.each(["/plataforma/recetas", "/cuenta/perfil"])("sends a visitor of %s to sign in and back", (path) => {
    pathname = path;
    render(<RequireSession>privado</RequireSession>);
    expect(replace).toHaveBeenCalledWith(`/entrar?next=${encodeURIComponent(path)}`);
    expect(screen.queryByText("privado")).not.toBeInTheDocument();
  });

  it("shows the page to a signed-in person and sends them home when they sign out", () => {
    pathname = "/plataforma/recetas";
    signInAs({ id: "u1", name: "Ana" });
    render(<RequireSession>privado</RequireSession>);
    expect(screen.getByText("privado")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
    act(() => pb().authStore.clear());
    expect(replace).toHaveBeenCalledWith("/");
  });
});
