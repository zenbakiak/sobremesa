import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import es from "@/messages/es.json";
import { carouselPhotos, mainPhoto, type AboutPhoto } from "../photos";
import { About } from "./About";

// Vite gives a static image import as its URL; Next gives its size and blur too.
vi.mock("@/public/nosotrxs-main.webp", () => ({ default: image("main") }));
vi.mock("@/public/nosotrxs-carrusel-1.webp", () => ({ default: image("c1") }));
vi.mock("@/public/nosotrxs-carrusel-2.webp", () => ({ default: image("c2") }));

function image(name: string) {
  return { src: `/${name}.webp`, width: 1600, height: 1067, blurDataURL: "data:image/webp;base64,AA" };
}

const msg = (key: string) => (es as Record<string, string>)[key];

const carousel = () => within(screen.getByRole("region", { name: es["about.carousel"] }));

afterEach(() => vi.restoreAllMocks());

describe("About", () => {
  it("shows Nosotrxs as the only h1, both paragraphs and every photo of the list with its alt", () => {
    render(<About main={mainPhoto} carousel={carouselPhotos} />);
    const [h1, ...others] = screen.getAllByRole("heading", { level: 1 });
    expect(others).toHaveLength(0);
    expect(h1).toHaveTextContent("Nosotrxs");
    expect(screen.getByText(es["about.intro"])).toBeInTheDocument();
    expect(screen.getByText(es["about.body"])).toBeInTheDocument();

    const alts = [mainPhoto, ...carouselPhotos].map((p) => msg(p.alt));
    expect(alts.every(Boolean)).toBe(true);
    expect(screen.getAllByRole("img").map((img) => img.getAttribute("alt"))).toEqual(alts);
    expect(
      carousel()
        .getAllByRole("img")
        .map((img) => img.getAttribute("alt")),
    ).toEqual(alts.slice(1));
  });

  it("shows in the carousel a photo added to the list", () => {
    const extra: AboutPhoto = { src: image("c3"), alt: "about.mainAlt" };
    render(<About main={mainPhoto} carousel={[...carouselPhotos, extra]} />);
    expect(carousel().getAllByRole("listitem")).toHaveLength(3);
    expect(carousel().getAllByRole("img")[2]).toHaveAttribute("src", expect.stringContaining("c3"));
  });

  it("opens the viewer on the pressed photo, goes through all of them and gives focus back on Escape", async () => {
    const user = userEvent.setup();
    render(<About main={mainPhoto} carousel={carouselPhotos} />);
    const pressed = carousel().getByRole("button", { name: es["about.carousel1Alt"] });
    await user.click(pressed);

    const viewer = screen.getByRole("dialog", { name: es["about.photos"] });
    const shows = (n: number, key: string) => {
      expect(within(viewer).getByText(`Foto ${n} de 3`)).toBeInTheDocument();
      expect(within(viewer).getByRole("img")).toHaveAttribute("alt", msg(key));
    };
    shows(2, "about.carousel1Alt");
    await user.keyboard("{ArrowRight}");
    shows(3, "about.carousel2Alt");
    await user.keyboard("{ArrowRight}");
    shows(1, "about.mainAlt");
    await user.keyboard("{ArrowLeft}");
    shows(3, "about.carousel2Alt");
    await user.click(within(viewer).getByRole("button", { name: es["photoViewer.next"] }));
    shows(1, "about.mainAlt");
    await user.click(within(viewer).getByRole("button", { name: es["photoViewer.prev"] }));
    shows(3, "about.carousel2Alt");

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(pressed).toHaveFocus();
  });

  it("opens the main photo first", async () => {
    const user = userEvent.setup();
    render(<About main={mainPhoto} carousel={carouselPhotos} />);
    await user.click(screen.getByRole("button", { name: es["about.mainAlt"] }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Foto 1 de 3");
  });

  it("has no carousel buttons when every photo fits", () => {
    render(<About main={mainPhoto} carousel={carouselPhotos} />);
    expect(screen.queryByRole("button", { name: es["about.next"] })).not.toBeInTheDocument();
  });

  it("moves the carousel with buttons, each enabled only while there is more on its side", async () => {
    // jsdom lays nothing out: the row is 900 px wide with 1500 px of photos, scrolled to the start.
    vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(1500);
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(900);
    const scrollBy = vi.fn();
    const original = HTMLElement.prototype.scrollBy;
    HTMLElement.prototype.scrollBy = scrollBy;
    onTestFinished(() => {
      HTMLElement.prototype.scrollBy = original;
    });
    const user = userEvent.setup();
    render(<About main={mainPhoto} carousel={carouselPhotos} />);

    const prev = carousel().getByRole("button", { name: es["about.previous"] });
    const next = carousel().getByRole("button", { name: es["about.next"] });
    expect(prev.parentElement).toHaveClass("hidden", "md:flex");
    expect(prev).toBeDisabled();
    expect(next).toBeEnabled();
    await user.click(next);
    expect(scrollBy).toHaveBeenCalledWith({ left: 900 });
  });
});
