import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { PublicProfile } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import { ProfileHeader } from "./ProfileHeader";

const profile = (over: Partial<PublicProfile> = {}): PublicProfile => ({
  id: "u1",
  name: "Mariana Ortega",
  avatar: "",
  bio: "Cocinera de Linares.\nGuardo las recetas de mi familia.",
  recipes: 20,
  likes: 1,
  show_favorites: true,
  ...over,
});

afterEach(() => act(() => pb().authStore.clear()));

describe("ProfileHeader", () => {
  it("shows the name, the counters and the bio with its line breaks", () => {
    render(<ProfileHeader profile={profile()} />);
    expect(screen.getByRole("heading", { level: 1, name: "Mariana Ortega" })).toBeInTheDocument();
    const counts = screen.getByRole("list", { name: "Números de Mariana Ortega" });
    expect(counts).toHaveTextContent("20 recetas");
    expect(counts).toHaveTextContent("1 like");
    expect(counts).not.toHaveTextContent("1 likes");
    const bio = screen.getByText(/Cocinera de Linares/);
    expect(bio).toHaveClass("whitespace-pre-line");
    expect(bio.textContent).toBe("Cocinera de Linares.\nGuardo las recetas de mi familia.");
  });

  it("puts the initials in place of a missing photo, and an icon without a name", () => {
    const { container, unmount } = render(<ProfileHeader profile={profile()} />);
    expect(container.querySelector('[data-slot="initials"]')).toHaveTextContent(/^MO$/);
    unmount();
    const one = render(<ProfileHeader profile={profile({ name: "Mariana" })} />);
    expect(one.container.querySelector('[data-slot="initials"]')).toHaveTextContent(/^M$/);
    one.unmount();
    const none = render(<ProfileHeader profile={profile({ name: "" })} />);
    const fallback = none.container.querySelector('[data-slot="initials"]')!;
    expect(fallback).toHaveTextContent(/^$/);
    expect(fallback.querySelector("svg")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(es["perfil.noName"]);
  });

  it('offers "Editar perfil" only to the owner, and never "Agregar receta"', () => {
    const { unmount } = render(<ProfileHeader profile={profile()} />);
    expect(screen.queryByRole("link", { name: es["perfil.edit"] })).not.toBeInTheDocument();
    unmount();

    act(() => signInAs({ id: "u2", name: "Otra" }));
    const other = render(<ProfileHeader profile={profile()} />);
    expect(screen.queryByRole("link", { name: es["perfil.edit"] })).not.toBeInTheDocument();
    other.unmount();

    act(() => signInAs({ id: "u1", name: "Mariana Ortega" }));
    render(<ProfileHeader profile={profile()} />);
    expect(screen.getByRole("link", { name: es["perfil.edit"] })).toHaveAttribute("href", "/cuenta/perfil");
    expect(screen.queryByText(/Agregar receta/i)).not.toBeInTheDocument();
  });
});
