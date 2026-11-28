import type { Faq, FaqCategory } from "@sobremesa/shared";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { categorySchema, categoryValues, faqSchema, faqValues } from "./schema";

const issues = (res: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  res.success ? {} : Object.fromEntries(res.error!.issues.map((i) => [i.path.join("."), i.message]));

const valid = { category: "c1", question: "¿Qué es?", answer: "Una **mesa**.", order: 0, active: true };

describe("faqSchema", () => {
  it("asks for a category, a question and an answer (spaces don't count)", () => {
    expect(issues(faqSchema.safeParse(valid))).toEqual({});
    expect(issues(faqSchema.safeParse({ ...valid, category: "", question: "  ", answer: "" }))).toEqual({
      category: es["faqAdmin.categoryRequired"],
      question: es["faqAdmin.questionRequired"],
      answer: es["faqAdmin.answerRequired"],
    });
  });

  it("caps the question at 200 characters and the answer at 5000, and wants a whole order", () => {
    const res = faqSchema.safeParse({
      ...valid,
      question: "a".repeat(201),
      answer: "b".repeat(5001),
      order: 1.5,
    });
    expect(Object.keys(issues(res)).sort()).toEqual(["answer", "order", "question"]);
    expect(issues(faqSchema.safeParse({ ...valid, question: "a".repeat(200), order: -2 }))).toEqual({});
  });
});

describe("faqValues", () => {
  it("starts a new question active, in the given category, after the last order", () => {
    expect(faqValues(undefined, "c2", 4)).toEqual({
      ...valid,
      category: "c2",
      question: "",
      answer: "",
      order: 4,
    });
  });

  it("takes a stored question's fields and nothing else (no author)", () => {
    const faq = {
      ...valid,
      id: "f1",
      author: "u1",
      created: "",
      updated: "",
      active: false,
    } as unknown as Faq;
    expect(faqValues(faq)).toEqual({ ...valid, active: false });
  });
});

describe("categorySchema", () => {
  it("asks for a name of up to 80 and a menu label of up to 40, which may be empty", () => {
    expect(issues(categorySchema.safeParse({ name: "Recetas", nav_label: "", order: 1 }))).toEqual({});
    expect(issues(categorySchema.safeParse({ name: " ", nav_label: "x".repeat(41), order: 0 }))).toEqual({
      name: es["faqAdmin.nameRequired"],
      nav_label: es["form.tooLong"].replace("{n}", "40"),
    });
    expect(
      issues(categorySchema.safeParse({ name: "x".repeat(81), nav_label: "", order: 0 })),
    ).toHaveProperty("name");
  });

  it("gives a new category the next order, and a stored one its own values without slug", () => {
    expect(categoryValues(undefined, 3)).toEqual({ name: "", nav_label: "", order: 3 });
    const stored = { name: "A", nav_label: "B", order: 2, slug: "a", id: "c1" } as FaqCategory;
    expect(categoryValues(stored)).toEqual({ name: "A", nav_label: "B", order: 2 });
  });
});
