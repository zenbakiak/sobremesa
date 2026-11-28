import { ClientResponseError } from "pocketbase";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { slideErrors } from "./errors";

const failed = (status: number, data: object = {}) =>
  new ClientResponseError({ status, response: { status, message: "x", data } });

describe("slideErrors", () => {
  it("puts each field's error on it and the rest on the form", () => {
    expect(
      slideErrors(failed(400, { preset: { message: "Invalid value." }, author: { message: "Nope." } })),
    ).toEqual({ fields: { preset: "Invalid value." }, form: "Nope." });
  });

  it("says the save was refused when PocketBase names no field", () => {
    expect(slideErrors(failed(400))).toEqual({ fields: {}, form: es["form.rejected"] });
  });

  it("explains no connection, no permission, a missing slide and anything else", () => {
    expect(slideErrors(failed(0)).form).toBe(es["form.offline"]);
    expect(slideErrors(failed(403)).form).toBe(es["heroSlides.notAuthorizedBody"]);
    expect(slideErrors(failed(404)).form).toBe(es["heroSlides.notFound"]);
    expect(slideErrors(new Error("boom")).form).toBe(es["form.unexpected"]);
  });
});
