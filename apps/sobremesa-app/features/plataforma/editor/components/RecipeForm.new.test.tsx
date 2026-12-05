import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import es from "@/messages/es.json";
import { termOptions } from "../values";
import { RecipeForm } from "./RecipeForm";

// Sending a recipe that was new when the page opened (`recipe` null), without filling the three steps: the draft
// is faked, the form opens on the last step and every step counts as valid. RecipeForm.test.tsx covers the real flow.
const { track, moveTo } = vi.hoisted(() => ({ track: vi.fn(), moveTo: vi.fn() }));
vi.mock("@/lib/analytics", () => ({ track }));
vi.mock("@/lib/live", () => ({ useLive: () => {} }));
vi.mock("../useRecipeDraft", () => ({
  useRecipeDraft: () => ({ meta: undefined, stale: false, editable: true, flush: async () => {}, moveTo }),
}));
vi.mock("../schemas", async (actual) => ({
  ...(await actual<typeof import("../schemas")>()),
  firstInvalidStep: () => -1,
}));
vi.mock("../values", async (actual) => {
  const values = await actual<typeof import("../values")>();
  return { ...values, EMPTY_VALUES: { ...values.EMPTY_VALUES, wizard_step: 3 } };
});
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

describe("RecipeForm, new recipe", () => {
  it("counts the sending as a new recipe", async () => {
    moveTo.mockResolvedValue(undefined);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RecipeForm recipe={null} options={termOptions({ taxonomies: [], terms: [] })} authorId="u1" />
      </QueryClientProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: es["recipeForm.send"] }));
    await waitFor(() => expect(moveTo).toHaveBeenCalledWith("in_review"));
    expect(track.mock.calls).toEqual([["recipe_submitted_for_review", { is_new_recipe: true }]]);
  });
});
