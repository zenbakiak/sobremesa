import { ClientResponseError } from "pocketbase";
import { act, renderHook } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { serverErrors, showServerErrors } from "./server-errors";

const failed = (status: number, data: Record<string, unknown> = {}) =>
  new ClientResponseError({ status, response: { status, message: "Failed.", data } });

describe("serverErrors", () => {
  it("puts each validation error on its field, in Spanish when the code is known", () => {
    const err = failed(400, {
      email: { code: "validation_not_unique", message: "Value must be unique." },
      bio: { code: "validation_something_new", message: "Something new." },
    });
    expect(serverErrors(err)).toEqual({ fields: { email: es["form.emailTaken"], bio: "Something new." } });
  });

  it("gives a form message when no field is to blame", () => {
    expect(serverErrors(failed(400))).toEqual({ fields: {}, form: es["form.rejected"] });
    expect(serverErrors(failed(400), "Correo o contraseña incorrectos.")).toEqual({
      fields: {},
      form: "Correo o contraseña incorrectos.",
    });
    expect(serverErrors(failed(0))).toEqual({ fields: {}, form: es["form.offline"] });
    expect(serverErrors(failed(500))).toEqual({ fields: {}, form: es["form.unexpected"] });
    expect(serverErrors(new Error("boom"))).toEqual({ fields: {}, form: es["form.unexpected"] });
  });
});

/** A form with email and name that re-renders on errors (react-hook-form only tracks state that is read). */
function useTrackedForm() {
  const form = useForm({ defaultValues: { email: "", name: "" } });
  void form.formState.errors;
  return form;
}

describe("showServerErrors", () => {
  it("sets the errors of the form's fields on them and the rest on the form", () => {
    const { result } = renderHook(useTrackedForm);
    const err = failed(400, {
      email: { code: "validation_not_unique", message: "Value must be unique." },
      role: { code: "validation_whatever", message: "Not allowed." },
    });
    act(() => showServerErrors(result.current, err));
    expect(result.current.getFieldState("email").error?.message).toBe(es["form.emailTaken"]);
    expect(result.current.getFieldState("name").error).toBeUndefined();
    expect(result.current.formState.errors.root?.message).toBe("Not allowed.");
  });

  it("leaves the form message alone when every error has its field", () => {
    const { result } = renderHook(useTrackedForm);
    act(() => showServerErrors(result.current, failed(400, { email: { code: "validation_is_email" } })));
    expect(result.current.getFieldState("email").error?.message).toBe(es["form.emailInvalid"]);
    expect(result.current.formState.errors.root).toBeUndefined();
  });
});
