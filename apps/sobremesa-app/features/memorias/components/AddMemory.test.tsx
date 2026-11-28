import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { pb } from "@/lib/pb";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import { AddMemory } from "./AddMemory";

afterEach(() => act(() => pb().authStore.clear()));

const form = "/plataforma/recetas/pozole-rojo/memorias/new";
const cta = () => screen.getByRole("link", { name: es["addMemory.cta"] });

describe("AddMemory", () => {
  it("asks for a memory and takes a signed-in person to the paste form", () => {
    signInAs({ id: "u1", name: "Ana" });
    render(<AddMemory slug="pozole-rojo" hasMemories={false} />);
    expect(screen.getByRole("heading", { level: 2, name: es["addMemory.question"] })).toBeInTheDocument();
    expect(cta()).toHaveAttribute("href", form);
  });

  it("without a session, goes to sign in and back to the form", () => {
    render(<AddMemory slug="pozole-rojo" hasMemories={false} />);
    expect(cta()).toHaveAttribute("href", `/entrar?next=${encodeURIComponent(form)}`);
  });

  it("links the recipe's album only when it has published memories", () => {
    const album = () => screen.queryByRole("link", { name: es["addMemory.album"] });
    const { unmount } = render(<AddMemory slug="pozole-rojo" hasMemories={false} />);
    expect(album()).not.toBeInTheDocument();
    unmount();
    render(<AddMemory slug="pozole-rojo" hasMemories />);
    expect(album()).toHaveAttribute("href", "/recetas/pozole-rojo/memorias");
  });
});
