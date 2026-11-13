import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { BODY_MAX, embedLinks, memorySchema, savable, SUMMARY_MAX, TITLE_MAX } from "./schemas";
import { EMPTY_VALUES } from "./values";

const valid = { ...EMPTY_VALUES, title: "Así lo hacía mi abuela", body: "Cada domingo…" };
const errorsOf = (values: object) =>
  Object.fromEntries(
    (memorySchema.safeParse(values).error?.issues ?? []).map((i) => [String(i.path[0]), i.message]),
  );

describe("memorySchema", () => {
  it("accepts a memory with title, kind and body", () => {
    expect(memorySchema.safeParse(valid).success).toBe(true);
  });

  it("asks for title, kind and body before review", () => {
    expect(errorsOf({ ...valid, title: "  ", kind: "", body: "" })).toEqual({
      title: es["form.required"],
      kind: es["memoryForm.kindRequired"],
      body: es["form.required"],
    });
  });

  it("keeps the server's limits", () => {
    expect(
      Object.keys(
        errorsOf({
          ...valid,
          title: "a".repeat(TITLE_MAX + 1),
          summary: "a".repeat(SUMMARY_MAX + 1),
          body: "a".repeat(BODY_MAX + 1),
        }),
      ),
    ).toEqual(["title", "summary", "body"]);
    expect(memorySchema.safeParse({ ...valid, title: "a".repeat(TITLE_MAX) }).success).toBe(true);
  });

  it("asks for whole links in embeds, one per line", () => {
    expect(
      memorySchema.safeParse({ ...valid, embeds: "https://youtu.be/x\n\n http://vimeo.com/1 " }).success,
    ).toBe(true);
    expect(errorsOf({ ...valid, embeds: "https://youtu.be/x\nyoutube.com/watch" })).toEqual({
      embeds: es["memoryForm.embedsInvalid"],
    });
    expect(errorsOf({ ...valid, embeds: "javascript:alert(1)" })).toHaveProperty("embeds");
  });
});

describe("embedLinks", () => {
  it("returns the non-empty lines, trimmed", () => {
    expect(embedLinks(" https://a.mx \n\n https://b.mx")).toEqual(["https://a.mx", "https://b.mx"]);
  });
});

describe("savable", () => {
  it("saves a draft without body, but never without a title (it would get the slug «nota»)", () => {
    expect(savable("body", "")).toBe(true);
    expect(savable("title", "")).toBe(false);
    expect(savable("title", " ")).toBe(false);
    expect(savable("title", "Mi abuela")).toBe(true);
  });

  it("does not save a value over its limit or a malformed link", () => {
    expect(savable("summary", "a".repeat(SUMMARY_MAX + 1))).toBe(false);
    expect(savable("embeds", "no es un enlace")).toBe(false);
    expect(savable("kind", "poem")).toBe(true);
  });
});
