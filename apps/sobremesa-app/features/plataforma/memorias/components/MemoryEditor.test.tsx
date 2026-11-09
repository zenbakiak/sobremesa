import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Note } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import { editorTaxonomyQuery } from "../../editor/queries";
import { editorMemoryQuery } from "../queries";
import { MemoryEditor } from "./MemoryEditor";

// jsdom has no EventSource for PocketBase realtime.
vi.mock("@/lib/live", () => ({ useLive: () => {} }));

const note = (title: string) =>
  ({
    collectionId: "cn",
    collectionName: "notes",
    id: "n1",
    slug: "",
    status: "draft",
    title,
    kind: "memory",
    recipe: "",
    summary: "",
    body: "",
    cover: "",
    embeds: [],
    terms: [],
    updated: "2026-11-07 10:00:00.000Z",
  }) as unknown as Note;

beforeEach(() => signInAs({ id: "u1", name: "Ana", role: "author" }));
afterEach(() => act(() => pb().authStore.clear()));

describe("MemoryEditor", () => {
  it("reads the memory from the server on mount instead of showing the copy cached by an earlier visit", async () => {
    server.use(
      http.get("*/api/collections/notes/records/n1", () => HttpResponse.json(note("La abuela Chela"))),
      http.get("*/api/collections/media/records", () =>
        HttpResponse.json({ page: 1, perPage: 1000, totalItems: 0, totalPages: 1, items: [] }),
      ),
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(editorTaxonomyQuery().queryKey, { taxonomies: [], terms: [] });
    // What the first visit read, before its saves.
    client.setQueryData(editorMemoryQuery("n1").queryKey, note("La abuela"));
    render(
      <QueryClientProvider client={client}>
        <MemoryEditor id="n1" />
      </QueryClientProvider>,
    );
    expect(screen.getByRole("status")).toHaveTextContent(es["memoryForm.loading"]);
    expect(screen.queryByLabelText(es["memoryForm.title"])).not.toBeInTheDocument();
    expect(await screen.findByLabelText(es["memoryForm.title"])).toHaveValue("La abuela Chela");
  });
});
