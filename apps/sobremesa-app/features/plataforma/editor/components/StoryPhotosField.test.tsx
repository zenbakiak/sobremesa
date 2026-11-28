import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { server } from "@/lib/test/msw";
import es from "@/messages/es.json";
import { StoryPhotosField } from "./StoryPhotosField";

// jsdom has no canvas: the library is faked and answers a small WebP.
const compress = vi.hoisted(() => vi.fn());
vi.mock("browser-image-compression", () => ({ default: compress }));

// jsdom's File can't cross undici's FormData into MSW (fake-pb.ts): the writes are faked here, over the same list
// that MSW serves to the query.
type Stored = { id: string; recipe: string; file: string; sort: number; description: string };
const db = vi.hoisted(() => ({
  items: [] as Stored[],
  created: [] as { recipe: string; sort: number; file: File }[],
  updates: [] as { id: string; body: unknown }[],
}));
vi.mock("../queries", async (original) => ({
  ...(await original<typeof import("../queries")>()),
  addStoryPhoto: vi.fn(async (recipe: string, file: File, sort: number) => {
    db.created.push({ recipe, sort, file });
    const record = { id: `m${db.items.length + 1}`, recipe, file: file.name, sort, description: "" };
    db.items.push(record);
    return record;
  }),
  updateStoryPhoto: vi.fn(async (id: string, body: unknown) => {
    db.updates.push({ id, body });
    return { id };
  }),
}));

const MB = 1024 * 1024;
const owner = { collectionId: "sm_recipes", id: "r1" };
const photo = (name: string) => new File([new Uint8Array(5 * MB)], name, { type: "image/jpeg" });

/** The stored photos of the recipe, listed by MSW. */
function fakeMedia(initial: Stored[] = []) {
  db.items = initial.map((m) => ({ ...m, collectionId: "sm_media" }));
  db.created = [];
  db.updates = [];
  server.use(
    http.get("*/api/collections/media/records", () =>
      HttpResponse.json({
        page: 1,
        perPage: 1000,
        totalItems: db.items.length,
        totalPages: 1,
        items: db.items,
      }),
    ),
  );
  return db;
}

const renderField = (editable = true) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <StoryPhotosField owner={owner} editable={editable} />
    </QueryClientProvider>,
  );
const input = () => screen.getByLabelText(es["recipeForm.storyPhotos"]);
/** Photos are taken once the stored ones are known (their number and order). */
const ready = () => waitFor(() => expect(input()).toBeEnabled());

beforeEach(() => {
  compress.mockReset();
  compress.mockImplementation(async () => new File([new Uint8Array(300_000)], "x", { type: "image/webp" }));
});

describe("StoryPhotosField", () => {
  it("makes each photo smaller and stores it as media of the recipe, in order", async () => {
    const { created } = fakeMedia();
    renderField();
    expect(input()).toBeDisabled();
    await ready();
    await userEvent.upload(input(), [photo("abuela.jpg"), photo("cocina.jpg")]);
    const items = await screen.findAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(compress).toHaveBeenCalledTimes(2);
    expect(created.map((c) => [c.recipe, c.sort, c.file.name, c.file.type, c.file.size])).toEqual([
      ["r1", 0, "abuela.webp", "image/webp", 300_000],
      ["r1", 1, "cocina.webp", "image/webp", 300_000],
    ]);
  });

  it("takes 3 at most and says so", async () => {
    const { created } = fakeMedia([{ id: "m0", recipe: "r1", file: "a.webp", sort: 0, description: "" }]);
    renderField();
    await screen.findByRole("listitem");
    await userEvent.upload(input(), [photo("1.jpg"), photo("2.jpg"), photo("3.jpg")]);
    expect(
      await screen.findByText(es["recipeForm.storyPhotosTooMany"].replace("{n}", "3")),
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(3));
    expect(created.map((c) => c.file.name)).toEqual(["1.webp", "2.webp"]);
    expect(input()).toBeDisabled();
    expect(screen.getByText(es["recipeForm.storyPhotosFull"])).toBeInTheDocument();
  });

  it("refuses a photo that still weighs more than 2 MB once made smaller", async () => {
    const { created } = fakeMedia();
    compress.mockResolvedValue(new File([new Uint8Array(2.5 * MB)], "x", { type: "image/webp" }));
    renderField();
    await ready();
    await userEvent.upload(input(), photo("grande.jpg"));
    expect(
      await screen.findByText(es["recipeForm.storyPhotoTooBig"].replace("{name}", "grande.jpg")),
    ).toBeInTheDocument();
    expect(created).toEqual([]);
  });

  it("moves a photo and saves its description", async () => {
    const { updates } = fakeMedia([
      { id: "m1", recipe: "r1", file: "a.webp", sort: 0, description: "" },
      { id: "m2", recipe: "r1", file: "b.webp", sort: 1, description: "" },
    ]);
    renderField();
    const [first] = await screen.findAllByRole("listitem");
    await userEvent.click(
      within(first).getByRole("button", { name: es["recipeForm.storyPhotoDown"].replace("{n}", "1") }),
    );
    await waitFor(() =>
      expect(updates).toEqual(
        expect.arrayContaining([
          { id: "m2", body: { sort: 0 } },
          { id: "m1", body: { sort: 1 } },
        ]),
      ),
    );
    const description = screen.getByLabelText(es["recipeForm.storyPhotoDescription"].replace("{n}", "2"));
    await userEvent.type(description, "La cocina de Linares");
    await userEvent.tab();
    await waitFor(() =>
      expect(updates.at(-1)).toEqual({ id: "m2", body: { description: "La cocina de Linares" } }),
    );
  });

  it("uploads nothing when the recipe is no longer a draft", async () => {
    const { created } = fakeMedia();
    renderField(false);
    expect(input()).toBeDisabled();
    await userEvent.upload(input(), photo("abuela.jpg"));
    expect(created).toEqual([]);
  });
});
