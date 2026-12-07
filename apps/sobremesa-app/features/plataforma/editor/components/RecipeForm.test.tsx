import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { RecordService } from "pocketbase";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Recipe, Taxonomy, Term } from "@sobremesa/shared";
import { Toaster } from "@/components/ui/sonner";
import { pb } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import { termOptions } from "../values";
import { RecipeForm } from "./RecipeForm";

// jsdom has no EventSource for PocketBase realtime, nor the ResizeObserver of Radix's checkbox; nor the canvas that
// prepareImage needs: it is a spy each photo has to go through.
vi.mock("@/lib/live", () => ({ useLive: () => {} }));
const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("@/lib/analytics", () => ({ track }));
const prepare = vi.hoisted(() => vi.fn());
vi.mock("@/lib/images", async (actual) => ({
  ...(await actual<typeof import("@/lib/images")>()),
  prepareImage: prepare,
}));
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const base = { collectionId: "c", collectionName: "x" };
const options = termOptions({
  taxonomies: [
    { ...base, id: "tr", key: "region", name: { es: "Región" } },
    { ...base, id: "to", key: "occasion", name: { es: "Ocasión" } },
    { ...base, id: "td", key: "dish_type", name: { es: "Tipo de platillo" } },
  ] as Taxonomy[],
  terms: [
    {
      ...base,
      id: "nl",
      taxonomy: "tr",
      key: "nuevo_leon",
      name: { es: "Nuevo León" },
      parent: "",
      active: true,
    },
    { ...base, id: "fi", taxonomy: "to", key: "party", name: { es: "Fiesta" }, parent: "", active: true },
    { ...base, id: "po", taxonomy: "td", key: "stew", name: { es: "Guiso" }, parent: "", active: true },
  ] as Term[],
});

const story =
  "Mi abuela la preparaba cada domingo en el rancho de Linares, con leña de mezquite y mucha paciencia.";
const recipe = (extra: Partial<Recipe> = {}) =>
  ({
    ...base,
    collectionName: "recipes",
    id: "r1",
    slug: "",
    status: "draft",
    title: "Cabrito al pastor",
    servings: 4,
    terms: ["nl"],
    summary: "",
    prep_minutes: 0,
    cook_minutes: 0,
    ingredients_text: "1 cabrito",
    instructions: "Asar a la leña.",
    cover: "cabrito.webp",
    shared_by: "",
    own_recipe: true,
    sharer_story: story,
    memory: story,
    manuscript_photo: "",
    family_photo: "",
    wizard_step: 3,
    updated: "2026-11-07 10:00:00.000Z",
    ...extra,
  }) as Recipe;

const records = "*/api/collections/recipes/records";

function renderForm(r: Recipe | null, anyStatus = false) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RecipeForm recipe={r} options={options} authorId="u1" anyStatus={anyStatus} />
      <Toaster />
    </QueryClientProvider>,
  );
}

const current = () => screen.getByRole("listitem", { current: "step" });
const button = (name: string) => screen.getByRole("button", { name });

beforeEach(() => {
  signInAs({ id: "u1", name: "Ana", role: "author" });
  track.mockClear();
});
afterEach(() => act(() => pb().authStore.clear()));

describe("RecipeForm", () => {
  it("does not move on while the open step has errors, and shows them under their fields", async () => {
    renderForm(null);
    expect(screen.getByRole("note")).toHaveTextContent(es["recipeForm.tipsTitle"]);
    await userEvent.click(button(es["recipeForm.next"]));
    expect(current()).toHaveTextContent(es["recipeForm.step1.title"]);
    expect(await screen.findByText(es["form.required"])).toBeInTheDocument();
    expect(screen.getByText(es["recipeForm.regionRequired"])).toBeInTheDocument();
    expect(screen.getByLabelText(es["recipeForm.title"])).toHaveFocus();

    await userEvent.type(screen.getByLabelText(es["recipeForm.title"]), "Cabrito");
    await userEvent.selectOptions(screen.getByLabelText(es["recipeForm.region"]), "nl");
    expect(screen.getByLabelText(es["recipeForm.municipality"])).toBeDisabled();
    await userEvent.click(button(es["recipeForm.next"]));
    expect(current()).toHaveTextContent(es["recipeForm.step2.title"]);
  });

  it("creates the draft once the title is valid and moves the URL to its /editar", async () => {
    const created = vi.fn();
    server.use(
      http.post(records, async ({ request }) => {
        created(await request.json());
        return HttpResponse.json(recipe({ id: "nuevo", wizard_step: 1, terms: [] }));
      }),
    );
    renderForm(null);
    await userEvent.type(screen.getByLabelText(es["recipeForm.title"]), "Cabrito");
    await waitFor(() => expect(created).toHaveBeenCalledTimes(1), { timeout: 3000 });
    // With the defaults the server doesn't have: 1 serving (never touched) and the open step.
    expect(created.mock.calls[0][0]).toEqual({
      title: "Cabrito",
      servings: 1,
      wizard_step: 1,
      author: "u1",
      status: "draft",
    });
    expect(window.location.pathname).toBe("/plataforma/recetas/nuevo/editar");
    expect(await screen.findByText(es["recipeForm.saved"])).toBeInTheDocument();
  });

  it("saves the 1 serving it shows for a recipe stored with 0", async () => {
    const bodies: unknown[] = [];
    server.use(
      http.patch(`${records}/r1`, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(recipe({ updated: "2026-11-07 10:01:00.000Z" }));
      }),
    );
    renderForm(recipe({ servings: 0, wizard_step: 1 }));
    expect(screen.getByLabelText(es["recipeForm.servings"])).toHaveValue(1);
    await userEvent.type(screen.getByLabelText(es["recipeForm.title"]), " de leche");
    await waitFor(() => expect(bodies).toEqual([{ title: "Cabrito al pastor de leche", servings: 1 }]), {
      timeout: 3000,
    });
  });

  it("shows the 8 fields of step 1 in the order of PRD-15, without «Más opciones…»; the times only take digits", async () => {
    server.use(http.patch(`${records}/r1`, () => HttpResponse.json(recipe())));
    renderForm(recipe({ wizard_step: 1 }));
    const step = within(current());
    const field = (key: keyof typeof es) => step.getByLabelText(es[key]);
    const group = (key: keyof typeof es) => step.getByRole("group", { name: es[key] });
    const fields = [
      field("recipeForm.title"),
      field("recipeForm.servings"),
      field("recipeForm.region"),
      field("recipeForm.municipality"),
      field("recipeForm.summary"),
      group("recipeForm.occasions"),
      field("recipeForm.prep_minutes"),
      field("recipeForm.cook_minutes"),
      group("recipeForm.dishTypes"),
    ];
    for (const [i, node] of fields.slice(1).entries())
      expect(fields[i].compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole("button", { name: /más opciones/i })).not.toBeInTheDocument();
    for (const name of ["prep_minutes", "cook_minutes"] as const) {
      const input = screen.getByLabelText(es[`recipeForm.${name}`]);
      await userEvent.type(input, "4a5 min.");
      expect(input).toHaveValue("45");
    }
  });

  it("makes each of the three photos smaller with prepareImage before saving it", async () => {
    server.use(http.patch(`${records}/r1`, () => HttpResponse.json(recipe())));
    // What autosave hands to the SDK (jsdom can't read a multipart body back in MSW).
    const update = vi.spyOn(RecordService.prototype, "update");
    const saved = () =>
      Object.fromEntries(
        update.mock.calls.flatMap(([, body]) =>
          Object.entries(body as Record<string, unknown>).flatMap(([name, value]) =>
            value instanceof File ? [[name, value.name]] : [],
          ),
        ),
      );
    prepare.mockImplementation(
      async (file: File) => new File(["chica"], `chica-${file.name}`, { type: "image/webp" }),
    );
    URL.createObjectURL = vi.fn(() => "blob:vista");
    URL.revokeObjectURL = vi.fn();
    const photo = (name: string) => new File([new Uint8Array(3 * 1024 * 1024)], name, { type: "image/jpeg" });

    renderForm(recipe({ wizard_step: 2 }));
    await userEvent.upload(screen.getByLabelText(es["recipeForm.cover"]), photo("platillo.jpg"));
    await userEvent.click(button(es["recipeForm.next"]));
    expect(current()).toHaveTextContent(es["recipeForm.step3.title"]);
    await userEvent.upload(screen.getByLabelText(es["recipeForm.manuscript"]), photo("libreta.jpg"));
    await userEvent.upload(screen.getByLabelText(es["recipeForm.family"]), photo("familia.jpg"));

    expect(prepare.mock.calls.map(([file]) => file.name)).toEqual([
      "platillo.jpg",
      "libreta.jpg",
      "familia.jpg",
    ]);
    await waitFor(
      () =>
        expect(saved()).toEqual({
          cover: "chica-platillo.jpg",
          manuscript_photo: "chica-libreta.jpg",
          family_photo: "chica-familia.jpg",
        }),
      { timeout: 4000 },
    );
    update.mockRestore();
  });

  it("gives the story and the memory titles and a preview, like the preparation", async () => {
    renderForm(recipe({ wizard_step: 3 }));
    expect(screen.getAllByRole("button", { name: es["recipeForm.heading"] })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: es["recipeForm.preview"] })).toHaveLength(2);
    await userEvent.click(screen.getAllByRole("button", { name: es["recipeForm.preview"] })[0]);
    const view = screen.getByRole("region", {
      name: es["recipeForm.previewOf"].replace("{label}", es["recipeForm.sharerStory"]),
    });
    expect(view).toHaveTextContent(story);
  });

  it("clears an error of a failed «Siguiente» as soon as the field is fixed", async () => {
    renderForm(recipe({ ingredients_text: "", wizard_step: 2 }));
    await userEvent.click(button(es["recipeForm.next"]));
    expect(await screen.findByText(es["form.required"])).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(es["recipeForm.ingredients"]), "1 cabrito");
    await waitFor(() => expect(screen.queryByText(es["form.required"])).not.toBeInTheDocument());
  });

  it("opens on the saved step; sending takes the person to the first step with an error", async () => {
    const bodies: unknown[] = [];
    server.use(
      http.patch(`${records}/r1`, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(recipe({ updated: "2026-11-07 10:01:00.000Z" }));
      }),
    );
    renderForm(recipe({ terms: [], own_recipe: false }));
    expect(current()).toHaveTextContent(es["recipeForm.step3.title"]);
    await userEvent.click(button(es["recipeForm.send"]));
    expect(current()).toHaveTextContent(es["recipeForm.step1.title"]);
    expect(await screen.findByText(es["recipeForm.regionRequired"])).toBeInTheDocument();
    expect(screen.getByLabelText(es["recipeForm.region"])).toHaveFocus();
    // Only the open step was saved; nothing was sent to review.
    await waitFor(() => expect(bodies).toEqual([{ wizard_step: 1 }]));
  });

  it("shows the server's 400 on its fields and goes to the first step with one of them", async () => {
    server.use(
      // Only sending gets the 400: saving the open step (after the jump) goes through.
      http.patch(`${records}/r1`, async ({ request }) =>
        "status" in ((await request.json()) as object)
          ? HttpResponse.json(
              {
                status: 400,
                message: "Faltan datos para enviar a revisión.",
                data: {
                  cover: {
                    code: "validation_required",
                    message: "Este dato es obligatorio para enviar a revisión.",
                  },
                  memory: { code: "validation_length_out_of_range", message: "Debe tener entre 100 y 1000." },
                },
              },
              { status: 400 },
            )
          : HttpResponse.json(recipe({ wizard_step: 2, updated: "2026-11-07 10:02:00.000Z" })),
      ),
    );
    renderForm(recipe());
    await userEvent.click(button(es["recipeForm.send"]));
    await waitFor(() => expect(current()).toHaveTextContent(es["recipeForm.step2.title"]));
    expect(screen.getByText("Este dato es obligatorio para enviar a revisión.")).toBeInTheDocument();
    expect(await screen.findByText("Faltan datos para enviar a revisión.")).toBeInTheDocument();
    expect(track).not.toHaveBeenCalled();
  });

  it("after sending, the recipe is read-only with the notice «En revisión» and the way back", async () => {
    let body: unknown;
    server.use(
      http.patch(`${records}/r1`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(recipe({ status: "in_review", updated: "2026-11-07 10:05:00.000Z" }));
      }),
    );
    renderForm(recipe());
    await userEvent.click(button(es["recipeForm.send"]));
    const notice = await screen.findByRole("status");
    expect(notice).toHaveTextContent(es["recipeForm.readOnly.in_review"]);
    expect(body).toEqual({ status: "in_review" });
    expect(track.mock.calls).toEqual([["recipe_submitted_for_review", { is_new_recipe: false }]]);
    expect(within(notice).getByRole("button", { name: es["myRecipes.withdraw"] })).toBeEnabled();
    expect(screen.queryByRole("button", { name: es["recipeForm.send"] })).not.toBeInTheDocument();
    expect(screen.getByLabelText(es["recipeForm.memory"])).toBeDisabled();
  });

  it("opens a published recipe read-only, browsable, with «Despublicar para editar»", async () => {
    renderForm(recipe({ status: "published", slug: "cabrito", wizard_step: 1 }));
    expect(screen.getByRole("status")).toHaveTextContent(es["recipeForm.readOnly.published"]);
    expect(screen.getByRole("button", { name: es["myRecipes.unpublish"] })).toBeInTheDocument();
    expect(screen.getByLabelText(es["recipeForm.title"])).toBeDisabled();
    await userEvent.click(button(es["recipeForm.next"]));
    expect(current()).toHaveTextContent(es["recipeForm.step2.title"]);
  });

  it("for an admin (anyStatus), edits a published recipe without the status notice and saves it without moving it", async () => {
    const bodies: unknown[] = [];
    server.use(
      http.patch(`${records}/r1`, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(recipe({ status: "published", updated: "2026-11-07 10:01:00.000Z" }));
      }),
    );
    renderForm(recipe({ status: "published", slug: "cabrito", wizard_step: 1 }), true);
    expect(screen.queryByText(es["recipeForm.readOnlyBody.published"])).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: es["myRecipes.unpublish"] })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(es["recipeForm.title"]), " de leche");
    await waitFor(() => expect(bodies).toEqual([{ title: "Cabrito al pastor de leche" }]), { timeout: 3000 });
  });

  it("for an admin (anyStatus), offers no «Enviar a revisión» on the last step, published or draft", async () => {
    renderForm(recipe({ status: "published", slug: "cabrito", wizard_step: 3 }), true);
    expect(current()).toHaveTextContent(es["recipeForm.step3.title"]);
    expect(screen.getByLabelText(es["recipeForm.memory"])).toBeEnabled();
    expect(screen.queryByRole("button", { name: es["recipeForm.send"] })).not.toBeInTheDocument();
    cleanup();
    renderForm(recipe({ wizard_step: 3 }), true);
    expect(current()).toHaveTextContent(es["recipeForm.step3.title"]);
    expect(screen.queryByRole("button", { name: es["recipeForm.send"] })).not.toBeInTheDocument();
  });
});
