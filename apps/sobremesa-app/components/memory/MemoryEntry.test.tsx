import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MemoryItem } from "@sobremesa/shared";
import es from "@/messages/es.json";
import { pb } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import { signInAs } from "@/lib/test/session";
import { entryTilt } from "./entry";
import { memoryItem, photo } from "./test-items";
import { MemoryEntry, type MemoryEntryProps } from "./MemoryEntry";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

let tracked: { event: string; targets: string[] }[] = [];
beforeEach(() => {
  tracked = [];
  server.use(
    http.post("*/api/sobremesa/track", async ({ request }) => {
      tracked.push((await request.json()) as (typeof tracked)[number]);
      return new HttpResponse(null, { status: 204 });
    }),
  );
});
afterEach(() => {
  act(() => pb().authStore.clear());
  push.mockReset();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

function renderEntry(item: MemoryItem, props: Omit<MemoryEntryProps, "item"> = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryEntry item={item} {...props} />
    </QueryClientProvider>,
  );
  return { ...view, article: view.container.querySelector("article")! };
}

const kindIcon = (name: string) => screen.getByRole("img", { name });

describe("MemoryEntry by kind", () => {
  it("memory: date, title, text, cream paper and orange tape", () => {
    const { article } = renderEntry(memoryItem());
    expect(screen.getByText("10 de noviembre")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Los domingos de caldo" })).toBeInTheDocument();
    expect(screen.getByText("Mi abuela Chelo hacía este caldo.")).toBeInTheDocument();
    expect(article).toHaveClass("bg-crema");
    expect(article.querySelector("[data-tape]")).toHaveAttribute("data-tape", "orange");
    expect(kindIcon(es["album.kind.memory"])).toBeInTheDocument();
    expect(screen.getByText("Maru Treviño")).toBeInTheDocument();
  });

  it("poem: centered verses on peach, with who wrote it", () => {
    const { article } = renderEntry(
      memoryItem({
        kind: "poem",
        title: "Quien prueba, regresa",
        body: "Hierve despacio\nla tarde",
        attribution: "Ramiro G.",
      }),
    );
    expect(article).toHaveClass("bg-receta-velo");
    expect(screen.getByRole("heading")).toHaveClass("text-center");
    const verses = screen.getByText(/Hierve despacio/).closest("div")!;
    expect(verses).toHaveClass("text-center", "whitespace-pre-line");
    expect(screen.getByText("Ramiro G.")).toBeInTheDocument();
    expect(kindIcon(es["album.kind.poem"])).toBeInTheDocument();
  });

  it("quote: the words in a quote on cobalt with who said them, no title, blue tape", () => {
    const { article } = renderEntry(
      memoryItem({
        kind: "quote",
        title: "",
        body: "El caldo no se apura.",
        attribution: "Lo decía mi tía Nena",
      }),
    );
    expect(article).toHaveClass("bg-cobalto", "text-crema");
    expect(article.querySelector("blockquote")).toHaveTextContent("El caldo no se apura.");
    expect(screen.getByText("Lo decía mi tía Nena")).toBeInTheDocument();
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    expect(article.querySelector("[data-tape]")).toHaveAttribute("data-tape", "blue");
  });

  it("photo: the image with its description and its handwritten caption, no dots for one", () => {
    renderEntry(
      memoryItem({
        kind: "photo_set",
        title: "",
        body: "",
        media: [photo("m1", "Una olla", "La olla verde")],
      }),
    );
    const img = screen.getByRole("img", { name: "Una olla" });
    expect(img).toHaveAttribute("src", "http://127.0.0.1:8090/api/files/sm_media/m1/m1.jpg?thumb=600x400");
    expect(img).toHaveClass("object-cover");
    expect(screen.getByText("La olla verde")).toHaveClass("font-postal", "text-postal-tinta");
    expect(screen.queryByRole("button", { name: /Imagen 1/ })).not.toBeInTheDocument();
  });

  it("illustration: the whole drawing on cream", () => {
    renderEntry(memoryItem({ kind: "illustration_set", media: [photo("m1", "Una olla dibujada")] }));
    expect(screen.getByRole("img", { name: "Una olla dibujada" })).toHaveClass("object-contain", "bg-crema");
    expect(kindIcon(es["album.kind.illustration_set"])).toBeInTheDocument();
  });

  it("video file: its first frame and, once read, its length", () => {
    const { article } = renderEntry(
      memoryItem({
        kind: "video",
        title: "Así se pica",
        body: "",
        media: [{ ...photo("v1", ""), url: "/api/files/v1.mp4" }],
      }),
    );
    const video = article.querySelector("video")!;
    expect(video).toHaveAttribute("preload", "metadata");
    expect(video).not.toHaveAttribute("controls");
    expect(screen.queryByText("0:48")).not.toBeInTheDocument();
    Object.defineProperty(video, "duration", { value: 48 });
    fireEvent.loadedMetadata(video);
    expect(screen.getByText("0:48")).toBeInTheDocument();
  });

  it("YouTube link: its thumbnail, no length; Vimeo: a plain box", () => {
    const yt = {
      url: "https://youtu.be/dQw4w9WgXcQ",
      provider: "youtube" as const,
      src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    };
    const { article, unmount } = renderEntry(memoryItem({ kind: "video", embeds: [yt] }));
    expect(article.querySelector("img")).toHaveAttribute(
      "src",
      "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
    );
    expect(article.querySelector("video")).toBeNull();
    unmount();
    const vimeo = {
      url: "https://vimeo.com/76979871",
      provider: "vimeo" as const,
      src: "https://player.vimeo.com/video/76979871",
    };
    const second = renderEntry(memoryItem({ kind: "video", embeds: [vimeo] }));
    expect(second.article.querySelector("img, video, iframe")).toBeNull();
  });

  it("audio: ▶, twelve decorative bars and the length", () => {
    const { article } = renderEntry(
      memoryItem({
        kind: "audio",
        title: "Cuándo va el cilantro",
        media: [{ ...photo("a1", ""), url: "/api/files/a1.webm" }],
      }),
    );
    const bars = article.querySelector(".h-14[aria-hidden]")!;
    expect(bars.children).toHaveLength(12);
    const audio = article.querySelector("audio")!;
    Object.defineProperty(audio, "duration", { value: 72 });
    fireEvent.loadedMetadata(audio);
    expect(screen.getByText("1:12")).toBeInTheDocument();
    // On the card ▶ is a picture: the card's own button opens the viewer.
    expect(screen.queryByRole("button", { name: es["album.play"] })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Cuándo va el cilantro" })).toHaveClass("text-tinta");
  });
});

describe("MemoryEntry carousel", () => {
  const two = memoryItem({
    kind: "photo_set",
    media: [photo("m1", "La olla", "Primera"), photo("m2", "El plato", "Segunda")],
  });

  it("has one dot per image and the second dot shows the second image", async () => {
    renderEntry(two);
    const dots = within(screen.getByRole("group", { name: es["album.images"] })).getAllByRole("button");
    expect(dots.map((d) => d.getAttribute("aria-label"))).toEqual(["Imagen 1 de 2", "Imagen 2 de 2"]);
    expect(dots[0]).toHaveAttribute("aria-current", "true");
    await userEvent.click(dots[1]);
    expect(screen.getByRole("img", { name: "El plato" })).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "La olla" })).not.toBeInTheDocument();
    expect(screen.getByText("Segunda")).toBeInTheDocument();
    expect(dots[1]).toHaveAttribute("aria-current", "true");
  });

  it("moves with ← and → on a dot, wrapping, and keeps those keys to itself", () => {
    const outer = vi.fn();
    document.addEventListener("keydown", outer);
    renderEntry(two);
    const [first, second] = screen.getAllByRole("button", { name: /Imagen \d de 2/ });
    fireEvent.keyDown(first, { key: "ArrowRight" });
    expect(screen.getByRole("img", { name: "El plato" })).toBeInTheDocument();
    expect(second).toHaveFocus();
    fireEvent.keyDown(second, { key: "ArrowRight" });
    expect(screen.getByRole("img", { name: "La olla" })).toBeInTheDocument();
    expect(outer).not.toHaveBeenCalled();
    document.removeEventListener("keydown", outer);
  });

  it("moves with a sideways swipe, which doesn't open the viewer", () => {
    const onOpen = vi.fn();
    renderEntry(two, { onOpen });
    const open = screen.getByRole("button", { name: /Abrir foto/ });
    fireEvent.pointerDown(open, { pointerId: 1, clientX: 200, clientY: 100 });
    fireEvent.pointerUp(open, { pointerId: 1, clientX: 100, clientY: 105 });
    fireEvent.click(open);
    expect(screen.getByRole("img", { name: "El plato" })).toBeInTheDocument();
    expect(onOpen).not.toHaveBeenCalled();
    // A plain tap opens it.
    fireEvent.pointerDown(open, { pointerId: 2, clientX: 100, clientY: 100 });
    fireEvent.pointerUp(open, { pointerId: 2, clientX: 101, clientY: 100 });
    fireEvent.click(open);
    expect(onOpen).toHaveBeenCalledWith(two);
  });
});

describe("MemoryEntry heart and bookmark", () => {
  it("gives a heart with aria-pressed and shows the count in a balloon on focus", async () => {
    const sent: unknown[] = [];
    server.use(
      http.post("*/api/sobremesa/like", async ({ request }) => {
        const body = (await request.json()) as { target: string; liked: boolean };
        sent.push(body);
        return HttpResponse.json({ likes: 13, liked: true });
      }),
    );
    renderEntry(memoryItem());
    const heart = screen.getByRole("button", { name: es["stats.like"] });
    expect(heart).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    act(() => heart.focus());
    expect(screen.getByRole("tooltip")).toHaveTextContent("12 corazones");
    expect(heart).toHaveAccessibleDescription("12 corazones");
    await userEvent.click(heart);
    await waitFor(() => expect(heart).toHaveAttribute("aria-pressed", "true"));
    expect(screen.getByRole("tooltip")).toHaveTextContent("13 corazones");
    expect(sent).toEqual([{ target: "notes/nota1xxxxxxxxxx", liked: true }]);
  });

  it("without a session, Guardar goes to sign in and back here", async () => {
    window.history.replaceState(null, "", "/recetas/caldo-de-verduras/memorias?tipo=photo_set");
    renderEntry(memoryItem());
    const save = screen.getByRole("button", { name: es["album.save"] });
    expect(save).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(save);
    expect(push).toHaveBeenCalledWith(
      `/entrar?next=${encodeURIComponent("/recetas/caldo-de-verduras/memorias?tipo=photo_set")}`,
    );
    expect(save).toHaveAttribute("aria-pressed", "false");
  });

  it("saves and forgets a memory as the signed-in person", async () => {
    signInAs({ id: "u1", name: "Ana" });
    const calls: string[] = [];
    server.use(
      http.post("*/api/collections/bookmarks/records", async ({ request }) => {
        const body = (await request.json()) as { user: string; target: string };
        calls.push(`create ${body.user} ${body.target}`);
        return HttpResponse.json({ id: "b1", ...body });
      }),
      http.get("*/api/collections/bookmarks/records", ({ request }) => {
        const filter = new URL(request.url).searchParams.get("filter") ?? "";
        calls.push(`find ${filter.includes("u1") && filter.includes("notes/nota1xxxxxxxxxx")}`);
        return HttpResponse.json({
          page: 1,
          perPage: 1,
          totalItems: 1,
          totalPages: 1,
          items: [{ id: "b1" }],
        });
      }),
      http.delete("*/api/collections/bookmarks/records/:id", ({ params }) => {
        calls.push(`delete ${params.id}`);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderEntry(memoryItem({ saved: false }));
    const save = screen.getByRole("button", { name: es["album.save"] });
    await userEvent.click(save);
    expect(save).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(calls).toEqual(["create u1 notes/nota1xxxxxxxxxx"]));
    await userEvent.click(save);
    expect(save).toHaveAttribute("aria-pressed", "false");
    await waitFor(() => expect(calls).toEqual(["create u1 notes/nota1xxxxxxxxxx", "find true", "delete b1"]));
    expect(push).not.toHaveBeenCalled();
  });

  it("undoes Guardar and says so when the server refuses it", async () => {
    signInAs({ id: "u1", name: "Ana" });
    server.use(
      http.post("*/api/collections/bookmarks/records", () =>
        HttpResponse.json({ status: 400, message: "No", data: {} }, { status: 400 }),
      ),
    );
    renderEntry(memoryItem({ saved: false }));
    const save = screen.getByRole("button", { name: es["album.save"] });
    await userEvent.click(save);
    expect(await screen.findByRole("alert")).toHaveTextContent(es["album.saveError"]);
    expect(save).toHaveAttribute("aria-pressed", "false");
  });
});

describe("MemoryEntry frame", () => {
  it('says "Del álbum de…" only when asked, linking to the album', () => {
    const { unmount } = renderEntry(memoryItem());
    expect(screen.queryByText(/Del álbum de/)).not.toBeInTheDocument();
    unmount();
    renderEntry(memoryItem(), { showAlbum: true });
    expect(screen.getByRole("link", { name: "Del álbum de Caldo de verduras" })).toHaveAttribute(
      "href",
      "/recetas/caldo-de-verduras/memorias",
    );
  });

  it("links the signature to the profile of who uploaded it, even when it names someone else", async () => {
    const onOpen = vi.fn();
    renderEntry(memoryItem({ signature: "Mi abuela Chelo", author: "autora2xxxxxxxx" }), { onOpen });
    const link = screen.getByRole("link", { name: "Mi abuela Chelo" });
    expect(link).toHaveAttribute("href", "/perfil/autora2xxxxxxxx");
    expect(link).toHaveClass("relative", "z-1");
    await userEvent.click(link);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("has no ♥ nor Guardar in a preview, and keeps the signature", () => {
    const { unmount } = renderEntry(memoryItem(), { large: true });
    expect(screen.getByRole("button", { name: es["stats.like"] })).toBeInTheDocument();
    unmount();
    renderEntry(memoryItem(), { large: true, preview: true });
    expect(screen.queryByRole("button", { name: es["stats.like"] })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: es["album.save"] })).not.toBeInTheDocument();
    expect(screen.getByText("Maru Treviño")).toBeInTheDocument();
  });

  it("tilts the same for the same id, and not at all with reduced motion", () => {
    const id = "k3m9xq2v7t1pzab";
    expect(entryTilt(id)).not.toBe(0);
    const a = renderEntry(memoryItem({ id }));
    const tilt = a.article.style.rotate;
    expect(tilt).toBe(`${entryTilt(id)}deg`);
    a.unmount();
    expect(renderEntry(memoryItem({ id })).article.style.rotate).toBe(tilt);
    cleanup();

    vi.stubGlobal("matchMedia", (q: string) => ({
      matches: q === "(prefers-reduced-motion: reduce)",
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    expect(renderEntry(memoryItem({ id })).article.style.rotate).toBe("");
  });

  it("is one button that opens the viewer, named by kind and signature, with ♥ and Guardar apart", async () => {
    const onOpen = vi.fn();
    const item = memoryItem({ kind: "photo_set", media: [photo("m1", "La olla")] });
    renderEntry(item, { onOpen });
    await userEvent.click(screen.getByRole("button", { name: "Abrir foto de Maru Treviño" }));
    expect(onOpen).toHaveBeenCalledWith(item);
    server.use(http.post("*/api/sobremesa/like", () => HttpResponse.json({ likes: 13, liked: true })));
    await userEvent.click(screen.getByRole("button", { name: es["stats.like"] }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("has no open button without onOpen, and the big one shows the year", () => {
    renderEntry(memoryItem(), { large: true });
    expect(screen.queryByRole("button", { name: /Abrir/ })).not.toBeInTheDocument();
    expect(screen.getByText("10 de noviembre de 2026")).toBeInTheDocument();
  });

  it("counts one impression per listed card, in one request, and none for the big card", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryEntry item={memoryItem({ id: "a1" })} />
        <MemoryEntry item={memoryItem({ id: "b2" })} />
        <MemoryEntry item={memoryItem({ id: "c3" })} large />
      </QueryClientProvider>,
    );
    await waitFor(() =>
      expect(tracked).toEqual([{ event: "impression", targets: ["notes/a1", "notes/b2"] }]),
    );
  });
});

describe("MemoryEntry when the list didn't know", () => {
  it("asks the server for the heart when the item has no `liked`", async () => {
    server.use(
      http.get("*/api/sobremesa/stats", () =>
        HttpResponse.json({ "notes/nota1xxxxxxxxxx": { impressions: 0, views: 3, likes: 5, liked: true } }),
      ),
    );
    renderEntry(memoryItem({ liked: undefined }));
    const heart = screen.getByRole("button", { name: es["stats.like"] });
    await waitFor(() => expect(heart).toHaveAttribute("aria-pressed", "true"));
    expect(heart).toHaveAccessibleDescription("5 corazones");
  });

  it("asks for the bookmark when the item has no `saved` and someone is signed in", async () => {
    signInAs({ id: "u1", name: "Ana" });
    server.use(
      http.get("*/api/collections/bookmarks/records", () =>
        HttpResponse.json({ page: 1, perPage: 1, totalItems: 1, totalPages: 1, items: [{ id: "b1" }] }),
      ),
    );
    renderEntry(memoryItem({ saved: undefined }));
    const save = screen.getByRole("button", { name: es["album.save"] });
    await waitFor(() => expect(save).toHaveAttribute("aria-pressed", "true"));
  });
});

describe("MemoryEntry small and large", () => {
  const long = memoryItem({ body: "Palabra ".repeat(60) }); // 480 characters
  const textOf = (article: HTMLElement) => article.querySelector(".font-receta")!;

  it("cuts a text over 400 characters with a fade on the card only", () => {
    const card = renderEntry(long);
    expect(textOf(card.article)).toHaveClass("max-h-72", "overflow-hidden", "mask-b-from-60%");
    card.unmount();
    const big = renderEntry(long, { large: true });
    expect(textOf(big.article)).not.toHaveClass("max-h-72");
    big.unmount();
    const short = renderEntry(memoryItem({ body: "Palabra ".repeat(50) })); // 400: not cut
    expect(textOf(short.article)).not.toHaveClass("max-h-72");
  });

  it("shows the whole file in big and the thumbnail on the card", () => {
    const item = memoryItem({ kind: "photo_set", media: [photo("m1", "La olla")] });
    const card = renderEntry(item);
    expect(screen.getByRole("img", { name: "La olla" })).toHaveAttribute(
      "src",
      "http://127.0.0.1:8090/api/files/sm_media/m1/m1.jpg?thumb=600x400",
    );
    card.unmount();
    renderEntry(item, { large: true });
    expect(screen.getByRole("img", { name: "La olla" })).toHaveAttribute(
      "src",
      "http://127.0.0.1:8090/api/files/sm_media/m1/m1.jpg",
    );
  });

  it("fills the audio bars with what has played in big, and keeps the drawn ones on the card", () => {
    const item = memoryItem({ kind: "audio", media: [{ ...photo("a1", ""), url: "/api/files/a1.webm" }] });
    const blue = (article: HTMLElement) =>
      article.querySelectorAll(".h-14[aria-hidden] > .bg-cobalto").length;
    const card = renderEntry(item);
    expect(blue(card.article)).toBe(5);
    card.unmount();
    const big = renderEntry(item, { large: true });
    expect(blue(big.article)).toBe(0);
    const audio = big.article.querySelector("audio")!;
    Object.defineProperty(audio, "duration", { value: 72 });
    Object.defineProperty(audio, "currentTime", { value: 54, configurable: true });
    fireEvent.timeUpdate(audio);
    expect(blue(big.article)).toBe(9);
  });
});
