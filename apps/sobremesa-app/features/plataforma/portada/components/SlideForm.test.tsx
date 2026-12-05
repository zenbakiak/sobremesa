import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse } from "msw";
import type { RecordSubscription } from "pocketbase";
import type { HeroSlide } from "@sobremesa/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pb } from "@/lib/pb";
import es from "@/messages/es.json";
import { SlideForm } from "./SlideForm";

// jsdom has no EventSource for PocketBase realtime, nor a canvas: realtime and the compression library are faked.
const live = vi.hoisted(() => ({ fire: undefined as unknown as (e: RecordSubscription) => void }));
vi.mock("@/lib/live", () => ({
  useLive: (...[, onChange]: [unknown, (e: RecordSubscription) => void]) => (live.fire = onChange),
}));
const compress = vi.hoisted(() => vi.fn());
vi.mock("browser-image-compression", () => ({ default: compress }));
const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("@/lib/analytics", () => ({ track }));
// Nor ResizeObserver, which Radix's Switch measures itself with.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const MB = 1024 * 1024;
const slide: HeroSlide = {
  id: "s1",
  collectionId: "hero",
  collectionName: "hero_slides",
  background_image: "fondo.webp",
  content: "> Cita",
  preset: "zoom",
  duration: 7000,
  order: 2,
  active: true,
  author: "u1",
  created: "2026-11-20 10:00:00.000Z",
  updated: "2026-11-20 10:00:00.000Z",
};

const photo = () => new File([new Uint8Array(5 * MB)], "mesa.jpg", { type: "image/jpeg" });
const webp = (bytes: number) => new File([new Uint8Array(bytes)], "mesa.webp", { type: "image/webp" });
const input = () => screen.getByLabelText(es["heroSlides.image"]);

/** Answers the SDK's next request with `status`/`json` and keeps its body (jsdom's File can't reach MSW). */
function respond(status: number, json: object) {
  const sent: { body?: FormData; method?: string } = {};
  pb().beforeSend = (url, options) => {
    Object.assign(sent, { body: options.body as FormData, method: options.method });
    return { url, options: { ...options, fetch: async () => HttpResponse.json(json, { status }) } };
  };
  return sent;
}

function renderForm(props: { slide?: HeroSlide; nextOrder?: number }) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SlideForm {...props} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  compress.mockReset();
  track.mockClear();
});
afterEach(() => {
  pb().beforeSend = undefined;
  push.mockReset();
});

describe("SlideForm", () => {
  it("asks a new slide for its background before sending anything", async () => {
    const sent = respond(200, slide);
    renderForm({ nextOrder: 3 });
    await userEvent.click(screen.getByRole("button", { name: es["heroSlides.create"] }));
    expect(await screen.findByText(es["heroSlides.imageRequired"])).toBeInTheDocument();
    expect(sent.body).toBeUndefined();
  });

  it("makes the photo smaller, then creates the slide with the defaults after the last order, without author", async () => {
    const sent = respond(200, slide);
    compress.mockResolvedValue(webp(900_000));
    renderForm({ nextOrder: 3 });
    await userEvent.upload(input(), photo());
    await waitFor(() => expect(input()).toBeEnabled());
    expect(compress.mock.calls[0][1]).toMatchObject({ maxWidthOrHeight: 2000, maxSizeMB: 1.8 });
    await userEvent.type(screen.getByLabelText(es["heroSlides.content"]), "### Hola");
    await userEvent.click(screen.getByRole("button", { name: es["heroSlides.create"] }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/plataforma/portada"));
    expect(sent.method).toBe("POST");
    const body = Object.fromEntries(sent.body!);
    expect(body).toMatchObject({
      content: "### Hola",
      preset: "fade",
      duration: "5000",
      order: "3",
      active: "true",
    });
    expect(body.background_image).toMatchObject({ name: "mesa.webp", size: 900_000 });
    expect(body).not.toHaveProperty("author");
    expect(track.mock.calls).toEqual([["hero_slide_saved", { action: "created", active: true }]]);
  });

  it("saves an edited slide and goes back to the list", async () => {
    respond(200, slide);
    renderForm({ slide });
    await userEvent.click(screen.getByRole("button", { name: es["form.save"] }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/plataforma/portada"));
    expect(track.mock.calls).toEqual([["hero_slide_saved", { action: "updated", active: true }]]);
  });

  it("refuses a photo that still weighs 2.5 MB after making it smaller", async () => {
    compress.mockResolvedValue(webp(2.5 * MB));
    renderForm({ nextOrder: 0 });
    await userEvent.upload(input(), photo());
    expect(await screen.findByText(es["heroSlides.imageTooBig"])).toBeInTheDocument();
  });

  it("edits a slide keeping its background, and shows the server's error on its field", async () => {
    const sent = respond(400, { status: 400, message: "x", data: { duration: { message: "Muy corta." } } });
    renderForm({ slide });
    await userEvent.click(screen.getByRole("button", { name: es["form.save"] }));
    expect(await screen.findByText("Muy corta.")).toBeInTheDocument();
    expect(track).not.toHaveBeenCalled();
    expect(sent.method).toBe("PATCH");
    expect(Object.fromEntries(sent.body!)).toEqual({
      content: "> Cita",
      preset: "zoom",
      duration: "7000",
      order: "2",
      active: "true",
    });
    expect(push).not.toHaveBeenCalled();
  });

  it("takes a newer version when it has no changes, and offers to reload when it has", async () => {
    renderForm({ slide });
    const content = screen.getByLabelText(es["heroSlides.content"]);
    act(() =>
      live.fire({
        action: "update",
        record: { ...slide, content: "> Nueva", updated: "2026-11-21 10:00:00.000Z" },
      }),
    );
    await waitFor(() => expect(content).toHaveValue("> Nueva"));

    await userEvent.type(content, " mía");
    act(() =>
      live.fire({
        action: "update",
        record: { ...slide, content: "> Otra", updated: "2026-11-22 10:00:00.000Z" },
      }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(es["heroSlides.stale"]);
    expect(content).toHaveValue("> Nueva mía");
  });
});
