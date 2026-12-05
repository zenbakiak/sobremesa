import type { LegalPage } from "@sobremesa/shared";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { legalSchema, legalValues } from "./schema";

const issues = (res: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  res.success ? {} : Object.fromEntries(res.error!.issues.map((i) => [i.path.join("."), i.message]));

describe("legalSchema", () => {
  it("asks for a title (spaces don't count) and lets the body be empty", () => {
    expect(issues(legalSchema.safeParse({ title: "Aviso", body: "" }))).toEqual({});
    expect(issues(legalSchema.safeParse({ title: "  ", body: "Texto" }))).toEqual({
      title: es["legalAdmin.titleRequired"],
    });
  });

  it("caps the title at 120 characters and the body at 100000", () => {
    expect(issues(legalSchema.safeParse({ title: "a".repeat(120), body: "b".repeat(100000) }))).toEqual({});
    const res = legalSchema.safeParse({ title: "a".repeat(121), body: "b".repeat(100001) });
    expect(Object.keys(issues(res)).sort()).toEqual(["body", "title"]);
  });
});

describe("legalValues", () => {
  it("takes only the title and the body: never the slug nor the author", () => {
    const page = {
      id: "l1",
      slug: "aviso-de-privacidad",
      title: "Aviso",
      body: "Texto",
      author: "u1",
    } as LegalPage;
    expect(legalValues(page)).toEqual({ title: "Aviso", body: "Texto" });
  });
});
