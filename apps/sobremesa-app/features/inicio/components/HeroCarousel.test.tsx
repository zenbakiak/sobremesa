import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import es from "@/messages/es.json";
import { TRANSITION_MS } from "../slides";
import { type CarouselSlide, HeroCarousel } from "./HeroCarousel";

const animate = vi.hoisted(() =>
  vi.fn<(target: Element, params: object) => { revert: () => void }>(() => ({ revert: () => {} })),
);
vi.mock("animejs", () => ({ animate }));

const slides: CarouselSlide[] = [
  { id: "a", image: "http://pb/a.jpg", preset: "fade", duration: 3000, content: <p>Primera</p> },
  { id: "b", image: "http://pb/b.jpg", preset: "zoom", duration: 8000, content: <p>Segunda</p> },
  { id: "c", image: "http://pb/c.jpg", preset: "nuevo", duration: 0, content: <p>Tercera</p> },
];

const current = () => document.querySelector('[data-slide="current"]');

function reducedMotion(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: reduce, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  animate.mockClear();
});

describe("HeroCarousel", () => {
  it("keeps each slide its own duration, then wraps to the first", () => {
    reducedMotion(false);
    render(<HeroCarousel slides={slides} />);
    expect(current()).toHaveTextContent("Primera");
    expect(animate).not.toHaveBeenCalled(); // the first one is there from the start

    act(() => vi.advanceTimersByTime(2999));
    expect(current()).toHaveTextContent("Primera");
    act(() => vi.advanceTimersByTime(1));
    expect(current()).toHaveTextContent("Segunda");

    act(() => vi.advanceTimersByTime(7999));
    expect(current()).toHaveTextContent("Segunda");
    act(() => vi.advanceTimersByTime(1));
    expect(current()).toHaveTextContent("Tercera");

    act(() => vi.advanceTimersByTime(5000)); // no valid duration: 5 s
    expect(current()).toHaveTextContent("Primera");
  });

  it("plays each slide's preset as it enters, and a fade for one it doesn't know", () => {
    reducedMotion(false);
    render(<HeroCarousel slides={slides} />);
    act(() => vi.advanceTimersByTime(3000));
    expect(animate).toHaveBeenLastCalledWith(
      current(),
      expect.objectContaining({ scale: [1.15, 1], duration: TRANSITION_MS, ease: "outQuad" }),
    );
    act(() => vi.advanceTimersByTime(8000));
    expect(animate).toHaveBeenLastCalledWith(current(), expect.objectContaining({ opacity: [0, 1] }));
    expect(animate.mock.lastCall?.[1]).not.toHaveProperty("scale");
    expect(animate).toHaveBeenCalledTimes(2);
  });

  it("zooms a ken-burns slide in for as long as it stays, undoing the last zoom when it enters again", () => {
    reducedMotion(false);
    const revert = vi.fn();
    animate.mockImplementation(() => ({ revert }));
    const burns: CarouselSlide[] = [
      { ...slides[0], preset: "ken-burns", duration: 6000 },
      { ...slides[1], preset: "fade", duration: 3000 },
    ];
    render(<HeroCarousel slides={burns} />);
    // The first slide doesn't enter, but it zooms.
    expect(animate).toHaveBeenCalledTimes(1);
    expect(animate).toHaveBeenLastCalledWith(
      current(),
      expect.objectContaining({ scale: [1, 1.08], duration: 6000, ease: "linear" }),
    );

    act(() => vi.advanceTimersByTime(6000));
    expect(animate).toHaveBeenCalledTimes(2); // the fade of the second one
    revert.mockClear();
    act(() => vi.advanceTimersByTime(3000));
    expect(current()).toHaveTextContent("Primera");
    expect(animate.mock.calls.slice(2).map(([, params]) => params)).toEqual([
      expect.objectContaining({ scale: [1, 1.08], duration: 6000 }),
      expect.objectContaining({ opacity: [0, 1], duration: TRANSITION_MS }),
    ]);
    // Its old zoom and the second slide's finished fade.
    expect(revert).toHaveBeenCalledTimes(2);
    animate.mockImplementation(() => ({ revert: () => {} }));
  });

  it("changes by a cut, without animation, with reduced motion (not even ken-burns' zoom)", () => {
    reducedMotion(true);
    render(<HeroCarousel slides={[{ ...slides[0], preset: "ken-burns" }, ...slides.slice(1)]} />);
    expect(animate).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(3000));
    expect(current()).toHaveTextContent("Segunda");
    expect(animate).not.toHaveBeenCalled();
  });

  it("hides the slides not on screen from screen readers and focus", () => {
    reducedMotion(false);
    render(<HeroCarousel slides={slides} />);
    const hidden = [...document.querySelectorAll('[aria-hidden="true"][inert]')];
    expect(hidden.map((el) => el.textContent)).toEqual(["Segunda", "Tercera"]);
  });

  it("pauses and resumes with its button", () => {
    reducedMotion(false);
    render(<HeroCarousel slides={slides} />);
    const pause = screen.getByRole("button", { name: es["home.heroPause"] });
    fireEvent.click(pause);
    expect(pause).toHaveAttribute("aria-pressed", "true");
    act(() => vi.advanceTimersByTime(10000));
    expect(current()).toHaveTextContent("Primera");
    fireEvent.click(pause);
    act(() => vi.advanceTimersByTime(3000));
    expect(current()).toHaveTextContent("Segunda");
  });

  it("stays still with one slide: no timer, no pause button", () => {
    reducedMotion(false);
    render(<HeroCarousel slides={slides.slice(0, 1)} />);
    act(() => vi.advanceTimersByTime(20000));
    expect(current()).toHaveTextContent("Primera");
    expect(screen.queryByRole("button")).toBeNull();
  });
});
