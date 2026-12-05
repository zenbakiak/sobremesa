import { ClientResponseError } from "pocketbase";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { faqErrors } from "./errors";

const failed = (status: number, data: object = {}, message = "x") =>
  new ClientResponseError({ status, response: { status, message, data } });
const names = ["question", "answer"] as const;

describe("faqErrors", () => {
  it("puts each field's error on it and the rest on the form", () => {
    expect(
      faqErrors(failed(400, { question: { message: "Muy larga." }, slug: { message: "Repetido." } }), names),
    ).toEqual({ fields: { question: "Muy larga." }, form: "Repetido." });
  });

  it("shows the server's reason when it names no field (a category that still has questions)", () => {
    expect(faqErrors(failed(400, {}, "La categoría tiene preguntas."), names)).toEqual({
      fields: {},
      form: "La categoría tiene preguntas.",
    });
    expect(faqErrors(failed(400, {}, ""), names)).toEqual({ fields: {}, form: es["form.rejected"] });
  });

  it("explains no connection, no permission, a missing record and anything else", () => {
    expect(faqErrors(failed(0), names).form).toBe(es["form.offline"]);
    expect(faqErrors(failed(403), names).form).toBe(es["faqAdmin.notAuthorizedBody"]);
    expect(faqErrors(failed(404), names).form).toBe(es["faqAdmin.notFound"]);
    expect(faqErrors(new Error("boom"), names).form).toBe(es["form.unexpected"]);
  });

  it("words no permission and a missing record with the texts it is given (the legal pages)", () => {
    const texts = { notAuthorized: "No puedes.", notFound: "No está." };
    expect(faqErrors(failed(403), names, texts).form).toBe("No puedes.");
    expect(faqErrors(failed(404), names, texts).form).toBe("No está.");
  });
});
