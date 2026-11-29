import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FavoritesPage, Recipe } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import { ProfileFavorites } from "./ProfileFavorites";

// jsdom has no EventSource for PocketBase realtime.
vi.mock("@/lib/live", () => ({ useLive: () => {} }));

const recipe = {
  id: "r1",
  collectionId: "sm_recipes",
  slug: "glorias",
  title: "Glorias",
  cover: "",
  author: "u9",
  expand: { author: { id: "u9", name: "Ana" }, terms: [] },
} as unknown as Recipe;
const list: FavoritesPage = { items: [recipe], page: 1, totalPages: 1, totalItems: 1 };
const hidden: FavoritesPage = { private: true, items: [], page: 1, totalPages: 0, totalItems: 0 };

/** The server answers as it would to the session the request carries: the owner (u1) always gets the list. */
function serve(show: boolean) {
  server.use(
    http.get("*/api/sobremesa/profiles/u1/favorites", () =>
      HttpResponse.json(show || pb().authStore.record?.id === "u1" ? list : hidden),
    ),
  );
}

function renderFavorites(initial: FavoritesPage, isHidden: boolean) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ProfileFavorites id="u1" name="Mariana" page={1} hidden={isHidden} initial={initial} />
    </QueryClientProvider>,
  );
}

afterEach(() => act(() => pb().authStore.clear()));

describe("ProfileFavorites", () => {
  it("lists the recipes with a heart, the author linking to their profile", async () => {
    serve(true);
    renderFavorites(list, false);
    expect(await screen.findByRole("link", { name: "Glorias" })).toHaveAttribute("href", "/recetas/glorias");
    expect(screen.getByRole("link", { name: "Ana" })).toHaveAttribute("href", "/perfil/u9");
  });

  it("tells anyone else that hidden favorites are private", async () => {
    serve(false);
    act(() => signInAs({ id: "u2", name: "Otra" }));
    renderFavorites(hidden, true);
    expect(await screen.findByText("Los favoritos de Mariana son privados.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Glorias" })).not.toBeInTheDocument();
  });

  it("shows the owner their hidden favorites, with where to show them", async () => {
    serve(false);
    act(() => signInAs({ id: "u1", name: "Mariana" }));
    renderFavorites(hidden, true);
    expect(await screen.findByRole("link", { name: "Glorias" })).toBeInTheDocument();
    expect(screen.queryByText(/son privados/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: es["perfil.privateOwnerLink"] })).toHaveAttribute(
      "href",
      "/cuenta/configuracion",
    );
  });

  it("gives the owner no notice when their favorites are shown", async () => {
    serve(true);
    act(() => signInAs({ id: "u1", name: "Mariana" }));
    renderFavorites(list, false);
    expect(await screen.findByRole("link", { name: "Glorias" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: es["perfil.privateOwnerLink"] })).not.toBeInTheDocument();
  });

  it("says when there are none", async () => {
    server.use(
      http.get("*/api/sobremesa/profiles/u1/favorites", () =>
        HttpResponse.json({ items: [], page: 1, totalPages: 0, totalItems: 0 }),
      ),
    );
    renderFavorites({ items: [], page: 1, totalPages: 0, totalItems: 0 }, false);
    expect(await screen.findByText(es["perfil.empty.favorites"])).toBeInTheDocument();
  });
});
