import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse } from "msw";
import type { FaqCategory } from "@sobremesa/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pb } from "@/lib/pb";
import es from "@/messages/es.json";
import { CategoryForm } from "./CategoryForm";

vi.mock("@/lib/live", () => ({ useLive: () => {} }));

const category: FaqCategory = {
  id: "c1",
  collectionId: "faqc",
  collectionName: "faq_categories",
  name: "Sobre el proyecto y el archivo",
  nav_label: "Sobre el proyecto",
  slug: "sobre-el-proyecto",
  order: 0,
  author: "u1",
  created: "2026-11-28 10:00:00.000Z",
  updated: "2026-11-28 10:00:00.000Z",
};

function respond(status: number, json: object) {
  const sent: { body?: Record<string, unknown>; method?: string } = {};
  pb().beforeSend = (url, options) => {
    Object.assign(sent, { body: options.body as Record<string, unknown>, method: options.method });
    return { url, options: { ...options, fetch: async () => HttpResponse.json(json, { status }) } };
  };
  return sent;
}

const renderForm = (props: Parameters<typeof CategoryForm>[0]) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CategoryForm {...props} />
    </QueryClientProvider>,
  );

afterEach(() => {
  pb().beforeSend = undefined;
});

describe("CategoryForm", () => {
  it("adds a category with its name, menu label and the next order (no slug, no author), then empties", async () => {
    const sent = respond(200, { ...category, id: "c2", order: 4 });
    renderForm({ nextOrder: 4 });
    const name = screen.getByLabelText(es["faqAdmin.categoryName"]);
    await userEvent.type(name, "Privacidad en la mesa");
    await userEvent.type(screen.getByLabelText(es["faqAdmin.navLabel"]), "Privacidad");
    await userEvent.click(screen.getByRole("button", { name: es["faqAdmin.createCategory"] }));

    await waitFor(() => expect(name).toHaveValue(""));
    expect(sent).toEqual({
      method: "POST",
      body: { name: "Privacidad en la mesa", nav_label: "Privacidad", order: 4 },
    });
    expect(screen.getByLabelText(es["faqAdmin.categoryOrder"])).toHaveValue(5);
    expect(screen.queryByRole("button", { name: es["faqAdmin.delete"] })).not.toBeInTheDocument();
  });

  it("renames a category, shows a repeated slug on the form and offers to delete it", async () => {
    const sent = respond(400, { status: 400, message: "x", data: { slug: { message: "Ya existe." } } });
    renderForm({ category });
    const name = screen.getByLabelText(es["faqAdmin.categoryName"]);
    await userEvent.clear(name);
    await userEvent.type(name, "Sobre el proyecto");
    await userEvent.click(
      screen.getByRole("button", { name: es["faqAdmin.saveCategoryOf"].replace("{name}", category.name) }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("Ya existe.");
    expect(sent).toEqual({
      method: "PATCH",
      body: { name: "Sobre el proyecto", nav_label: "Sobre el proyecto", order: 0 },
    });
    expect(
      screen.getByRole("button", { name: es["faqAdmin.deleteCategoryOf"].replace("{name}", category.name) }),
    ).toBeInTheDocument();
  });

  it("asks for a name", async () => {
    const sent = respond(200, category);
    renderForm({ nextOrder: 0 });
    await userEvent.click(screen.getByRole("button", { name: es["faqAdmin.createCategory"] }));
    expect(await screen.findByText(es["faqAdmin.nameRequired"])).toBeInTheDocument();
    expect(sent.method).toBeUndefined();
  });
});
