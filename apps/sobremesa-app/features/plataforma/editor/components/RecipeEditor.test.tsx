import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Recipe } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import { editorRecipeQuery, editorTaxonomyQuery } from "../queries";
import { RecipeEditor } from "./RecipeEditor";

// jsdom has no EventSource for PocketBase realtime.
vi.mock("@/lib/live", () => ({ useLive: () => {} }));

const recipe = (title: string) =>
  ({
    collectionId: "c",
    collectionName: "recipes",
    id: "r1",
    slug: "",
    status: "draft",
    title,
    servings: 4,
    terms: [],
    wizard_step: 1,
    updated: "2026-11-07 10:00:00.000Z",
  }) as unknown as Recipe;

beforeEach(() => signInAs({ id: "u1", name: "Ana", role: "author" }));
afterEach(() => act(() => pb().authStore.clear()));

describe("RecipeEditor", () => {
  it("reads the recipe from the server on mount instead of showing the copy cached by an earlier visit", async () => {
    server.use(
      http.get("*/api/collections/recipes/records/r1", () => HttpResponse.json(recipe("Cabrito de leche"))),
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(editorTaxonomyQuery().queryKey, { taxonomies: [], terms: [] });
    // What the first visit read, before its saves.
    client.setQueryData(editorRecipeQuery("r1").queryKey, recipe("Cabrito"));
    render(
      <QueryClientProvider client={client}>
        <RecipeEditor id="r1" />
      </QueryClientProvider>,
    );
    expect(screen.getByRole("status")).toHaveTextContent(es["recipeForm.loading"]);
    expect(screen.queryByLabelText(es["recipeForm.title"])).not.toBeInTheDocument();
    expect(await screen.findByLabelText(es["recipeForm.title"])).toHaveValue("Cabrito de leche");
  });

  it("heads a new recipe «Nueva Receta» and a stored one «Editar Receta», with its title under it", async () => {
    server.use(
      http.get("*/api/collections/recipes/records/r1", () => HttpResponse.json(recipe("Cabrito de leche"))),
    );
    const client = () => {
      const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      c.setQueryData(editorTaxonomyQuery().queryKey, { taxonomies: [], terms: [] });
      return c;
    };
    const { unmount } = render(
      <QueryClientProvider client={client()}>
        <RecipeEditor />
      </QueryClientProvider>,
    );
    expect(screen.getByRole("heading", { level: 1, name: es["recipeForm.newTitle"] })).toBeInTheDocument();
    unmount();

    render(
      <QueryClientProvider client={client()}>
        <RecipeEditor id="r1" />
      </QueryClientProvider>,
    );
    expect(screen.getByRole("heading", { level: 1, name: es["recipeForm.editTitle"] })).toBeInTheDocument();
    expect(await screen.findByText("Cabrito de leche", { selector: "p" })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });
});
