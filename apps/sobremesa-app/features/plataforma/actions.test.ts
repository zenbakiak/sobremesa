import { describe, expect, it } from "vitest";
import { rowActions } from "./actions";
import { MEMORIES, RECIPES } from "./kinds";

const recipe = { id: "r1", slug: "cabrito-nuevo-leon" };

describe("rowActions", () => {
  it("lets a draft be edited or archived", () => {
    expect(rowActions(RECIPES, { ...recipe, status: "draft" })).toEqual([
      { kind: "link", label: "myRecipes.edit", href: "/plataforma/recetas/r1/editar" },
      { kind: "status", label: "myRecipes.archive", to: "archived" },
    ]);
  });

  it("lets a recipe in review be seen or withdrawn to draft", () => {
    expect(rowActions(RECIPES, { ...recipe, status: "in_review" })).toEqual([
      { kind: "link", label: "myRecipes.view", href: "/plataforma/recetas/r1/editar" },
      { kind: "status", label: "myRecipes.withdraw", to: "draft" },
    ]);
  });

  it("links a published recipe to the site and asks before unpublishing it", () => {
    expect(rowActions(RECIPES, { ...recipe, status: "published" })).toEqual([
      { kind: "link", label: "myRecipes.viewOnSite", href: "/recetas/cabrito-nuevo-leon" },
      { kind: "status", label: "myRecipes.unpublish", to: "draft", confirm: true },
    ]);
  });

  it("restores an archived recipe to draft", () => {
    expect(rowActions(RECIPES, { ...recipe, status: "archived" })).toEqual([
      { kind: "status", label: "myRecipes.restore", to: "draft" },
    ]);
  });

  it("links a memory to its album's form and its own page", () => {
    const memory = {
      id: "n1",
      slug: "la-abuela-chela",
      expand: { recipe: { slug: "caldo", title: "Caldo" } },
    };
    expect(rowActions(MEMORIES, { ...memory, status: "draft" })[0]).toEqual({
      kind: "link",
      label: "myRecipes.edit",
      href: "/plataforma/recetas/caldo/memorias/n1/edit",
    });
    expect(rowActions(MEMORIES, { ...memory, status: "published" })[0]).toEqual({
      kind: "link",
      label: "myRecipes.viewOnSite",
      href: "/memorias/la-abuela-chela",
    });
  });

  it("only withdraws a memory in review, and doesn't edit one without its recipe", () => {
    const memory = { id: "n1", slug: "", expand: { recipe: { slug: "caldo", title: "Caldo" } } };
    expect(rowActions(MEMORIES, { ...memory, status: "in_review" })).toEqual([
      { kind: "status", label: "myRecipes.withdraw", to: "draft" },
    ]);
    expect(rowActions(MEMORIES, { id: "n2", slug: "", status: "draft" })).toEqual([
      { kind: "status", label: "myRecipes.archive", to: "archived" },
    ]);
  });
});
