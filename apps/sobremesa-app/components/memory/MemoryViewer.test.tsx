import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MemoryItem } from "@sobremesa/shared";
import es from "@/messages/es.json";
import { server } from "@/lib/test/msw";
import { memoryItem, photo } from "@/components/memory/test-items";
import { MemoryEntry } from "@/components/memory/MemoryEntry";
import { MemoryViewer } from "./MemoryViewer";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const ALBUM = "/recetas/caldo-de-verduras/memorias?tipo=todo";
const items = [
  memoryItem({ id: "n1", slug: "uno", title: "Primero" }),
  memoryItem({
    id: "n2",
    slug: "dos",
    title: "Segundo",
    kind: "photo_set",
    media: [photo("m1", "La olla"), photo("m2", "El plato")],
  }),
  memoryItem({ id: "n3", slug: "tres", title: "Tercero" }),
];

let tracked: { event: string; targets: string[] }[] = [];
beforeEach(() => {
  tracked = [];
  window.history.replaceState(null, "", ALBUM);
  server.use(
    http.post("*/api/sobremesa/track", async ({ request }) => {
      tracked.push((await request.json()) as (typeof tracked)[number]);
      return new HttpResponse(null, { status: 204 });
    }),
  );
});
afterEach(() => window.history.replaceState(null, "", "/"));

/** An album as the next task will build it: the cards, and the viewer moving through the loaded list. */
function Album({ list }: { list: MemoryItem[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      {list.map((item, i) => (
        <MemoryEntry key={item.id} item={item} onOpen={() => setOpen(i)} />
      ))}
      <MemoryViewer
        item={open === null ? null : list[open]}
        onClose={() => setOpen(null)}
        onPrev={open ? () => setOpen(open - 1) : undefined}
        onNext={open !== null && open < list.length - 1 ? () => setOpen(open + 1) : undefined}
      />
    </>
  );
}

function renderAlbum() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <Album list={items} />
    </QueryClientProvider>,
  );
}

const heading = () => screen.getByRole("dialog").querySelector("h3")!.textContent;
const newer = () => screen.getByRole("button", { name: es["album.newer"] });
const older = () => screen.getByRole("button", { name: es["album.older"] });

describe("MemoryViewer", () => {
  it("opens the card in big, at its own address, and counts a view", async () => {
    renderAlbum();
    await userEvent.click(screen.getAllByRole("button", { name: "Abrir memoria de Maru Treviño" })[0]);
    expect(screen.getByRole("dialog", { name: es["album.viewer"] })).toBeInTheDocument();
    expect(heading()).toBe("Primero");
    expect(screen.getByText("10 de noviembre de 2026")).toBeInTheDocument();
    expect(window.location.pathname).toBe("/memorias/uno");
    await waitFor(() => expect(tracked).toContainEqual({ event: "view", targets: ["notes/n1"] }));
  });

  it("disables Más reciente on the first memory and Anterior en el tiempo on the last", async () => {
    renderAlbum();
    await userEvent.click(screen.getAllByRole("button", { name: /^Abrir/ })[0]);
    expect(newer()).toBeDisabled();
    expect(older()).toBeEnabled();
    await userEvent.click(older());
    await userEvent.click(older());
    expect(heading()).toBe("Tercero");
    expect(older()).toBeDisabled();
    expect(newer()).toBeEnabled();
    await userEvent.click(newer());
    expect(heading()).toBe("Segundo");
  });

  it("moves with → and ←, and the address follows without adding history", async () => {
    renderAlbum();
    await userEvent.click(screen.getAllByRole("button", { name: /^Abrir/ })[0]);
    const length = window.history.length;
    await userEvent.keyboard("{ArrowRight}");
    expect(heading()).toBe("Segundo");
    expect(window.location.pathname).toBe("/memorias/dos");
    await userEvent.keyboard("{ArrowRight}");
    expect(heading()).toBe("Tercero");
    await userEvent.keyboard("{ArrowRight}"); // the last one: nothing further
    expect(heading()).toBe("Tercero");
    await userEvent.keyboard("{ArrowLeft}");
    expect(heading()).toBe("Segundo");
    expect(window.history.length).toBe(length);
  });

  it("leaves ← and → to the image dots when one has focus", async () => {
    renderAlbum();
    await userEvent.click(screen.getAllByRole("button", { name: /^Abrir/ })[1]);
    const dialog = screen.getByRole("dialog");
    const dot = dialog.querySelector<HTMLButtonElement>('[aria-label="Imagen 1 de 2"]')!;
    act(() => dot.focus());
    fireEvent.keyDown(dot, { key: "ArrowRight" });
    expect(heading()).toBe("Segundo");
    expect(dialog.querySelector('img[alt="El plato"]')).not.toBeNull();
  });

  it("leaves ← and → to a video player that has focus", async () => {
    const video = memoryItem({
      id: "v1",
      slug: "video",
      kind: "video",
      title: "Así se pica",
      media: [{ ...photo("v1", ""), url: "/api/files/v1.mp4" }],
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Album list={[video, ...items]} />
      </QueryClientProvider>,
    );
    await userEvent.click(screen.getAllByRole("button", { name: /^Abrir/ })[0]);
    const player = screen.getByRole("dialog").querySelector("video")!;
    expect(player).toHaveAttribute("controls");
    fireEvent.keyDown(player, { key: "ArrowRight" });
    expect(heading()).toBe("Así se pica");
    fireEvent.keyDown(older(), { key: "ArrowRight" });
    expect(heading()).toBe("Primero");
  });

  it("closes with Esc: the address comes back and focus returns to the card shown last", async () => {
    renderAlbum();
    await userEvent.click(screen.getAllByRole("button", { name: /^Abrir/ })[0]);
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(`${window.location.pathname}${window.location.search}`).toBe(ALBUM));
    expect(document.querySelector('[data-entry-open="n2"]')).toHaveFocus();
  });

  it("closes with Cerrar the same way", async () => {
    renderAlbum();
    await userEvent.click(screen.getAllByRole("button", { name: /^Abrir/ })[2]);
    expect(window.location.pathname).toBe("/memorias/tres");
    await userEvent.click(screen.getByRole("button", { name: es["ui.close"] }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(`${window.location.pathname}${window.location.search}`).toBe(ALBUM));
    expect(document.querySelector('[data-entry-open="n3"]')).toHaveFocus();
  });

  it("closes when the browser goes back", async () => {
    renderAlbum();
    await userEvent.click(screen.getAllByRole("button", { name: /^Abrir/ })[0]);
    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(`${window.location.pathname}${window.location.search}`).toBe(ALBUM);
  });

  it("plays the audio from ▶ in big", async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    const audio = memoryItem({ kind: "audio", media: [{ ...photo("a1", ""), url: "/api/files/a1.webm" }] });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryViewer item={audio} onClose={() => {}} />
      </QueryClientProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: es["album.play"] }));
    expect(play).toHaveBeenCalledTimes(1);
    fireEvent.play(screen.getByRole("dialog").querySelector("audio")!);
    expect(screen.getByRole("button", { name: es["album.pause"] })).toBeInTheDocument();
    vi.restoreAllMocks();
  });
});
