import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import es from "@/messages/es.json";
import type { RecipeCardData } from "@/components/RecipeCard";
import { RecipeCarousel } from "./RecipeCarousel";

const recipes = ["Caldo", "Cabrito", "Machacado"].map(
  (title, i) =>
    ({
      id: `r${i}`,
      collectionId: "sm_recipes",
      slug: title.toLowerCase(),
      title,
      cover: "",
    }) as RecipeCardData,
);

const front = (container: HTMLElement) => container.querySelector('[data-pos="0"]');

/**
 * Presses the mouse at (100, 100) on `el`, moves it by (`dx`, `dy`) and releases it there, then clicks as a pointer
 * does (`detail` 1). Returns whether that click opened the link (false when its default was prevented).
 */
const drag = (el: Element, dx: number, dy = 0, { button = 0, cancel = false } = {}) => {
  const pointer = { pointerId: 1, pointerType: "mouse", button };
  fireEvent.pointerDown(el, { ...pointer, clientX: 100, clientY: 100 });
  fireEvent.pointerMove(el, { ...pointer, clientX: 100 + dx, clientY: 100 + dy });
  if (cancel) fireEvent.pointerCancel(el, pointer);
  fireEvent.pointerUp(el, { ...pointer, clientX: 100 + dx, clientY: 100 + dy });
  return fireEvent.click(el, { detail: 1 });
};

// jsdom lacks pointer capture.
beforeAll(() => {
  HTMLElement.prototype.setPointerCapture = vi.fn();
});

describe("RecipeCarousel", () => {
  it("has labelled previous and next buttons that change the card in front", async () => {
    const { container } = render(<RecipeCarousel recipes={recipes} label="Recetas" />);
    expect(front(container)).toHaveTextContent("Caldo");

    await userEvent.click(screen.getByRole("button", { name: es["carousel.next"] }));
    expect(front(container)).toHaveTextContent("Cabrito");

    await userEvent.click(screen.getByRole("button", { name: es["carousel.previous"] }));
    await userEvent.click(screen.getByRole("button", { name: es["carousel.previous"] }));
    expect(front(container)).toHaveTextContent("Machacado");
  });

  it("moves with the arrow keys and leaves only the front card reachable", async () => {
    const { container } = render(<RecipeCarousel recipes={recipes} label="Recetas" />);
    screen.getByRole("button", { name: es["carousel.next"] }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(front(container)).toHaveTextContent("Cabrito");
    expect(front(container)).not.toHaveAttribute("inert");
    expect(container.querySelectorAll("[inert]")).toHaveLength(2);
  });

  it("moves to the next card on a drag to the left and back on one to the right", () => {
    const { container } = render(<RecipeCarousel recipes={recipes} label="Recetas" />);
    drag(front(container)!, -100);
    expect(front(container)).toHaveTextContent("Cabrito");
    drag(front(container)!, 100);
    expect(front(container)).toHaveTextContent("Caldo");
  });

  it("opens the card on a click with a tremble, but not after a drag, even one too short or vertical to move", () => {
    const { container } = render(<RecipeCarousel recipes={recipes} label="Recetas" />);
    const link = () => front(container)!.querySelector("a")!;
    expect(drag(link(), 3, 2)).toBe(true);
    for (const [dx, dy] of [
      [20, 0],
      [0, 150],
      [-60, 120],
    ]) {
      expect(drag(link(), dx, dy)).toBe(false);
      expect(front(container)).toHaveTextContent("Caldo");
    }
    expect(drag(link(), -100)).toBe(false);
    expect(front(container)).toHaveTextContent("Cabrito");
  });

  it("lets a keyboard click through after a touch swipe, which leaves no click of its own", () => {
    const { container } = render(<RecipeCarousel recipes={recipes} label="Recetas" />);
    const touch = { pointerId: 2, pointerType: "touch", clientY: 100 };
    fireEvent.pointerDown(front(container)!, { ...touch, clientX: 200 });
    fireEvent.pointerMove(front(container)!, { ...touch, clientX: 100 });
    fireEvent.pointerUp(front(container)!, { ...touch, clientX: 100 });
    expect(front(container)).toHaveTextContent("Cabrito");
    expect(fireEvent.click(front(container)!.querySelector("a")!, { detail: 0 })).toBe(true);
  });

  it("ignores the right and middle buttons and a gesture the browser cancelled", () => {
    const { container } = render(<RecipeCarousel recipes={recipes} label="Recetas" />);
    drag(front(container)!, -100, 0, { button: 2 });
    drag(front(container)!, -100, 0, { button: 1 });
    drag(front(container)!, -100, 0, { cancel: true });
    expect(front(container)).toHaveTextContent("Caldo");
  });

  it("moves one card on a horizontal wheel and none on a vertical one", () => {
    const { container } = render(<RecipeCarousel recipes={recipes} label="Recetas" />);
    const stage = container.querySelector(".coverflow-stage")!;
    expect(fireEvent.wheel(stage, { deltaX: 0, deltaY: 120 })).toBe(true);
    expect(front(container)).toHaveTextContent("Caldo");
    expect(fireEvent.wheel(stage, { deltaX: 120, deltaY: 0 })).toBe(false);
    fireEvent.wheel(stage, { deltaX: 120, deltaY: 0 });
    expect(front(container)).toHaveTextContent("Cabrito");
  });

  it("reads line-mode wheel deltas (Firefox's Shift + wheel) as pixels", () => {
    const { container } = render(<RecipeCarousel recipes={recipes} label="Recetas" />);
    fireEvent.wheel(container.querySelector(".coverflow-stage")!, { deltaX: 3, deltaMode: 1 });
    expect(front(container)).toHaveTextContent("Cabrito");
  });

  it("leaves drags and the wheel alone with a single recipe", () => {
    const { container } = render(<RecipeCarousel recipes={recipes.slice(0, 1)} label="Recetas" />);
    expect(fireEvent.wheel(container.querySelector(".coverflow-stage")!, { deltaX: 120 })).toBe(true);
    expect(drag(front(container)!.querySelector("a")!, -100)).toBe(true);
  });

  it("has no buttons with a single recipe", () => {
    render(<RecipeCarousel recipes={recipes.slice(0, 1)} label="Recetas" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
