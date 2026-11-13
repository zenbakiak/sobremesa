import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Recipe, Taxonomy, Term } from "@sobremesa/shared";
import { Toaster } from "@/components/ui/sonner";
import { pb } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import { termOptions } from "../values";
import { RecipeForm } from "./RecipeForm";

// jsdom has no EventSource for PocketBase realtime, nor the ResizeObserver of Radix's checkbox.
vi.mock("@/lib/live", () => ({ useLive: () => {} }));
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
  taxonomies: [{ ...base, id: "tr", key: "region", name: { es: "Región" } } as Taxonomy],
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

function renderForm(r: Recipe | null) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RecipeForm recipe={r} options={options} authorId="u1" />
      <Toaster />
    </QueryClientProvider>,
  );
}

const current = () => screen.getByRole("listitem", { current: "step" });
const button = (name: string) => screen.getByRole("button", { name });

beforeEach(() => signInAs({ id: "u1", name: "Ana", role: "author" }));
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

  it("shows the summary in step 1 and the times, under «Más opciones…», only take digits", async () => {
    server.use(http.patch(`${records}/r1`, () => HttpResponse.json(recipe())));
    renderForm(recipe({ wizard_step: 1 }));
    expect(screen.getByLabelText(es["recipeForm.summary"])).toBeVisible();
    expect(screen.queryByLabelText(es["recipeForm.prep_minutes"])).not.toBeInTheDocument();
    await userEvent.click(button(es["recipeForm.more"]));
    for (const name of ["prep_minutes", "cook_minutes"] as const) {
      const input = screen.getByLabelText(es[`recipeForm.${name}`]);
      await userEvent.type(input, "4a5 min.");
      expect(input).toHaveValue("45");
    }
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
});
