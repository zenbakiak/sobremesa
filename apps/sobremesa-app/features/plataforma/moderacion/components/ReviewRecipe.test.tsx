import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { Toaster } from "@/components/ui/sonner";
import { server } from "@/lib/test/msw";
import es from "@/messages/es.json";
import { ReviewRecipe } from "./ReviewRecipe";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/live", () => ({ useLive: () => {} }));

const one = "*/api/collections/recipes/records/r1";
const recipe = (extra = {}) => ({
  id: "r1",
  collectionId: "c1",
  collectionName: "recipes",
  title: "Cabrito",
  status: "in_review",
  own_recipe: false,
  shared_by: "Doña Lupe",
  sharer_story: "La aprendió en Linares.",
  memory: "Olía a leña.",
  manuscript_photo: "",
  family_photo: "",
  ...extra,
});

function renderReview() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ReviewRecipe id="r1" preview={(r) => <h1>{r.title}</h1>} />
      <Toaster />
    </QueryClientProvider>,
  );
}

/** Serves the recipe and keeps each PATCH body. */
function serve(bodies: unknown[], extra = {}) {
  server.use(
    http.get(one, () => HttpResponse.json(recipe(extra))),
    http.patch(one, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json(recipe({ status: "published" }));
    }),
  );
}

const dialog = () => within(screen.getByRole("alertdialog"));

describe("ReviewRecipe", () => {
  it("shows the preview and what the public doesn't see", async () => {
    serve([]);
    renderReview();
    expect(await screen.findByRole("heading", { level: 1, name: "Cabrito" })).toBeInTheDocument();
    const hidden = screen.getByRole("region", { name: es["moderation.private"] });
    expect(hidden).toHaveTextContent("Doña Lupe");
    expect(hidden).toHaveTextContent("La aprendió en Linares.");
    expect(hidden).toHaveTextContent("Olía a leña.");
  });

  it("shows the story and the memory as Markdown, as the stepper previews them", async () => {
    serve([], { sharer_story: "#### En Linares\nCon **leña**.", memory: "" });
    renderReview();
    const hidden = within(await screen.findByRole("region", { name: es["moderation.private"] }));
    expect(hidden.getByRole("heading", { level: 4, name: "En Linares" })).toBeInTheDocument();
    expect(hidden.getByText("leña").tagName).toBe("STRONG");
    expect(hidden.getByText(es["moderation.empty"])).toBeInTheDocument();
  });

  it("approves after confirming, with a toast, and goes back to the queue", async () => {
    const bodies: unknown[] = [];
    serve(bodies);
    renderReview();
    await userEvent.click(await screen.findByRole("button", { name: es["moderation.approve"] }));
    await userEvent.click(dialog().getByRole("button", { name: es["myRecipes.cancel"] }));
    expect(bodies).toEqual([]);

    await userEvent.click(screen.getByRole("button", { name: es["moderation.approve"] }));
    await userEvent.click(dialog().getByRole("button", { name: es["moderation.approveConfirm"] }));
    expect(await screen.findByText("«Cabrito» ya está publicada.")).toBeInTheDocument();
    expect(bodies).toEqual([{ status: "published" }]);
    expect(push).toHaveBeenCalledWith("/plataforma/moderacion");
  });

  it("won't send back without a note", async () => {
    const bodies: unknown[] = [];
    serve(bodies);
    renderReview();
    await userEvent.click(await screen.findByRole("button", { name: es["moderation.sendBack"] }));
    await userEvent.type(dialog().getByLabelText(es["moderation.note"]), "   ");
    await userEvent.click(dialog().getByRole("button", { name: es["moderation.sendBackConfirm"] }));
    expect(dialog().getByRole("alert")).toHaveTextContent(es["moderation.noteRequired"]);
    expect(dialog().getByLabelText(es["moderation.note"])).toHaveAttribute("aria-invalid", "true");
    expect(bodies).toEqual([]);
  });

  it("sends back to draft with the note", async () => {
    const bodies: unknown[] = [];
    serve(bodies);
    renderReview();
    await userEvent.click(await screen.findByRole("button", { name: es["moderation.sendBack"] }));
    await userEvent.type(dialog().getByLabelText(es["moderation.note"]), "  Falta la foto.  ");
    await userEvent.click(dialog().getByRole("button", { name: es["moderation.sendBackConfirm"] }));
    expect(await screen.findByText("«Cabrito» regresó a su autor con tu nota.")).toBeInTheDocument();
    expect(bodies).toEqual([{ status: "draft", review_note: "Falta la foto." }]);
  });

  it("shows the server's refusal and stays", async () => {
    push.mockClear();
    server.use(
      http.get(one, () => HttpResponse.json(recipe())),
      http.patch(one, () =>
        HttpResponse.json({ status: 403, message: "Sin permiso.", data: {} }, { status: 403 }),
      ),
    );
    renderReview();
    await userEvent.click(await screen.findByRole("button", { name: es["moderation.approve"] }));
    await userEvent.click(dialog().getByRole("button", { name: es["moderation.approveConfirm"] }));
    expect(await screen.findByText("Sin permiso.")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("offers no decision once the recipe left review", async () => {
    serve([], { status: "draft" });
    renderReview();
    expect(await screen.findByText(es["moderation.notInReview"])).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: es["moderation.approve"] })).not.toBeInTheDocument();
  });

  it("says it isn't there when the server answers 404", async () => {
    server.use(
      http.get(one, () => HttpResponse.json({ status: 404, message: "", data: {} }, { status: 404 })),
    );
    renderReview();
    expect(await screen.findByRole("alert")).toHaveTextContent(es["moderation.notFound"]);
  });
});
