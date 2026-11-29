import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { Suspense } from "react";
import { describe, expect, it, vi } from "vitest";
import { server } from "@/lib/test/msw";
import ReviewRecipePage from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/live", () => ({ useLive: () => {} }));

// The route puts the moderation page and the public recipe's content together: the preview must be the public page.
describe("/plataforma/moderacion/recetas/[id]", () => {
  it("previews the recipe as its public page: its color, the sharer's story with its photos", async () => {
    server.use(
      http.get("*/api/collections/recipes/records/r1", () =>
        HttpResponse.json({
          id: "r1",
          collectionId: "sm_recipes",
          collectionName: "recipes",
          title: "Cabrito",
          status: "in_review",
          color: "rgba(90, 50, 20, 1)",
          sharer_story: "La aprendió en Linares.",
          family_photo: "familia.jpg",
          manuscript_photo: "",
          instructions: "Asar a la leña.",
        }),
      ),
      http.get("*/api/collections/media/records", () =>
        HttpResponse.json({
          page: 1,
          perPage: 500,
          totalItems: 1,
          totalPages: 1,
          items: [{ id: "m1", collectionId: "sm_media", file: "olla.webp", description: "La olla" }],
        }),
      ),
      http.get("*/api/sobremesa/stats", () => HttpResponse.json({})),
    );
    const params = Promise.resolve({ id: "r1" });
    await act(async () => {
      render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <Suspense>
            <ReviewRecipePage params={params} />
          </Suspense>
        </QueryClientProvider>,
      );
    });
    const story = await screen.findByRole("region", { name: "La historia de quien compartió Cabrito" });
    expect(story).toHaveTextContent("La aprendió en Linares.");
    expect(
      within(story).getByRole("img", { name: "Foto de la familia que compartió Cabrito" }),
    ).toBeVisible();
    expect(within(story).getByRole("img", { name: "La olla" })).toBeVisible();
    const content = screen.getByRole("heading", { level: 1, name: "Cabrito" }).closest("article")!;
    expect(content.style.getPropertyValue("--color-receta-panel")).toBe("rgba(90, 50, 20, 1)");
    expect(content).toContainElement(story);
    expect(screen.getByRole("region", { name: "Preparación" })).toHaveTextContent("Asar a la leña.");
  });
});
