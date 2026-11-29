import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { authorLink } from "./authors";

describe("authorLink", () => {
  it("links an author's name to their profile", () => {
    expect(authorLink("u1", { name: "Mariana", deleted: false })).toEqual({
      name: "Mariana",
      href: "/perfil/u1",
    });
  });

  it("signs a cancelled account «Invitadx», with no link", () => {
    expect(authorLink("u1", { name: "Mariana", deleted: true })).toEqual({ name: es["author.deleted"] });
  });

  it("shows nothing without the author or their name", () => {
    expect(authorLink(undefined, { name: "Mariana", deleted: false })).toBeUndefined();
    expect(authorLink("u1", undefined)).toBeUndefined();
    expect(authorLink("u1", { name: "", deleted: false })).toBeUndefined();
  });
});
