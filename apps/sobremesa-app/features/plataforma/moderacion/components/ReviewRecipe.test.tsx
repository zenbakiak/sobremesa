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
const live = vi.hoisted(() => ({ subs: [] as unknown[] }));
vi.mock("@/lib/live", () => ({ useLive: (subs: unknown[]) => void (live.subs = subs) }));

const one = "*/api/collections/recipes/records/r1";
const mediaList = "*/api/collections/media/records";
const page = (items: unknown[]) =>
  HttpResponse.json({ page: 1, perPage: 500, totalItems: items.length, totalPages: 1, items });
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
      <ReviewRecipe
        id="r1"
        preview={(r, media) => (
          <>
            <h1>{r.title}</h1>
            <ul aria-label="story media">
              {media.map((m) => (
                <li key={m.id}>{m.id}</li>
              ))}
            </ul>
          </>
        )}
      />
      <Toaster />
    </QueryClientProvider>,
  );
}

/** Serves the recipe (without story photos) and keeps each PATCH body. */
function serve(bodies: unknown[], extra = {}) {
  server.use(
    http.get(one, () => HttpResponse.json(recipe(extra))),
    http.get(mediaList, () => page([])),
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
    expect(hidden).toHaveTextContent("Olía a leña.");
    // The story is public since PRD-18: the preview shows it, not this section.
    expect(hidden).not.toHaveTextContent("La aprendió en Linares.");
  });

  it("gives the preview the recipe's story photos, in their order, and refreshes when they change", async () => {
    let params: URLSearchParams | undefined;
    serve([]);
    server.use(
      http.get(mediaList, ({ request }) => {
        params = new URL(request.url).searchParams;
        return page([{ id: "m1" }, { id: "m2" }]);
      }),
    );
    renderReview();
    const list = await screen.findByRole("list", { name: "story media" });
    expect(
      within(list)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual(["m1", "m2"]);
    expect(params?.get("filter")).toBe('recipe = "r1"');
    expect(params?.get("sort")).toBe("sort,created");
    expect(live.subs).toEqual([
      { collection: "recipes", topic: "r1" },
      { collection: "media", filter: 'recipe = "r1"' },
    ]);
  });

  it("shows the memory as Markdown, as the stepper previews it", async () => {
    serve([], { memory: "#### En Linares\nCon **leña**." });
    renderReview();
    const hidden = within(await screen.findByRole("region", { name: es["moderation.private"] }));
    expect(hidden.getByRole("heading", { level: 4, name: "En Linares" })).toBeInTheDocument();
    expect(hidden.getByText("leña").tagName).toBe("STRONG");
  });

  it("says when who shared it is missing", async () => {
    serve([], { shared_by: "" });
    renderReview();
    const hidden = within(await screen.findByRole("region", { name: es["moderation.private"] }));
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
      http.get(mediaList, () => page([])),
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
      http.get(mediaList, () => page([])),
    );
    renderReview();
    expect(await screen.findByRole("alert")).toHaveTextContent(es["moderation.notFound"]);
  });
});
