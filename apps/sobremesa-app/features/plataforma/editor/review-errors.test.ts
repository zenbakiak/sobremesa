import { ClientResponseError } from "pocketbase";
import { describe, expect, it } from "vitest";
import { reviewErrors } from "./review-errors";

const rejected = (data: Record<string, { code: string; message: string }>) =>
  new ClientResponseError({
    status: 400,
    response: { status: 400, message: "Faltan datos para enviar a revisión.", data },
  });

describe("reviewErrors", () => {
  it("puts each missing field of the 400 on its field, the region on its select, and finds the first step", () => {
    const r = reviewErrors(
      rejected({
        memory: {
          code: "validation_length_out_of_range",
          message: "Debe tener entre 100 y 1000 caracteres.",
        },
        cover: { code: "validation_required", message: "Este dato es obligatorio para enviar a revisión." },
        terms: { code: "validation_missing_region", message: "Elige la región de la receta." },
      }),
    );
    expect(r.fields).toEqual({
      memory: "Debe tener entre 100 y 1000 caracteres.",
      cover: "Este dato es obligatorio para enviar a revisión.",
      region: "Elige la región de la receta.",
    });
    expect(r.step).toBe(0);
    expect(r.message).toBe("Faltan datos para enviar a revisión.");
  });

  it("finds a later step when only its fields are missing", () => {
    expect(reviewErrors(rejected({ sharer_story: { code: "x", message: "m" } })).step).toBe(2);
  });

  it("has no step for an error outside the form, and a generic message for anything that isn't a response", () => {
    const forbidden = new ClientResponseError({ status: 403, response: { message: "No." } });
    expect(reviewErrors(forbidden)).toEqual({ fields: {}, message: "No.", step: -1 });
    expect(reviewErrors(new Error("x")).step).toBe(-1);
  });
});
