import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import {
  AVATAR_MAX_BYTES,
  BIO_MAX,
  passwordSchema,
  profileSchema,
  settingsSchema,
  signInSchema,
  signUpSchema,
} from "./schemas";

/** The message of each failing field, by path. */
function errors(result: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}) {
  return Object.fromEntries((result.error?.issues ?? []).map((i) => [i.path.join("."), i.message]));
}

describe("signInSchema", () => {
  it("accepts an email and a password", () => {
    expect(signInSchema.safeParse({ email: "ana@ejemplo.mx", password: "x" }).success).toBe(true);
  });

  it("rejects a malformed email and an empty password", () => {
    expect(errors(signInSchema.safeParse({ email: "ana", password: "" }))).toEqual({
      email: es["form.emailInvalid"],
      password: es["form.required"],
    });
  });
});

describe("signUpSchema", () => {
  const valid = {
    name: "Ana",
    email: "ana@ejemplo.mx",
    password: "secreto123",
    passwordConfirm: "secreto123",
  };

  it("accepts a complete sign-up", () => {
    expect(signUpSchema.safeParse(valid).success).toBe(true);
  });

  it("requires a name and a password of at least 8 characters", () => {
    expect(
      errors(signUpSchema.safeParse({ ...valid, name: "  ", password: "corta", passwordConfirm: "corta" })),
    ).toEqual({ name: es["form.required"], password: es["form.passwordMin"].replace("{n}", "8") });
  });

  it("puts a mismatch on the confirmation", () => {
    expect(errors(signUpSchema.safeParse({ ...valid, passwordConfirm: "otra12345" }))).toEqual({
      passwordConfirm: es["form.passwordMismatch"],
    });
  });
});

describe("profileSchema", () => {
  it("accepts a name, a bio and an optional image", () => {
    expect(profileSchema.safeParse({ name: "Ana", bio: "" }).success).toBe(true);
    const avatar = new File(["x"], "ana.png", { type: "image/png" });
    expect(profileSchema.safeParse({ name: "Ana", bio: "Cocino.", avatar }).success).toBe(true);
  });

  it("limits the bio to the collection's 2000 characters", () => {
    expect(profileSchema.safeParse({ name: "Ana", bio: "a".repeat(BIO_MAX) }).success).toBe(true);
    expect(errors(profileSchema.safeParse({ name: "Ana", bio: "a".repeat(BIO_MAX + 1) }))).toEqual({
      bio: es["form.tooLong"].replace("{n}", "2000"),
    });
  });

  it("rejects files that are not images or are too big", () => {
    const pdf = new File(["x"], "cv.pdf", { type: "application/pdf" });
    expect(errors(profileSchema.safeParse({ name: "Ana", bio: "", avatar: pdf }))).toEqual({
      avatar: es["form.avatarType"],
    });
    const big = new File([new Uint8Array(AVATAR_MAX_BYTES + 1)], "big.png", { type: "image/png" });
    expect(errors(profileSchema.safeParse({ name: "Ana", bio: "", avatar: big }))).toEqual({
      avatar: es["form.avatarSize"].replace("{n}", "5"),
    });
  });
});

describe("settingsSchema", () => {
  it("keeps only the email visibility, so saving never sends a locale", () => {
    expect(settingsSchema.parse({ emailVisibility: true, locale: "en" })).toEqual({ emailVisibility: true });
    expect(settingsSchema.safeParse({ emailVisibility: "sí" }).success).toBe(false);
  });
});

describe("passwordSchema", () => {
  const valid = { oldPassword: "vieja", password: "nueva1234", passwordConfirm: "nueva1234" };

  it("accepts the current password and a confirmed new one", () => {
    expect(passwordSchema.safeParse(valid).success).toBe(true);
  });

  it("requires the current password, 8 characters and a matching confirmation", () => {
    expect(
      errors(passwordSchema.safeParse({ oldPassword: "", password: "corta", passwordConfirm: "x" })),
    ).toEqual({
      oldPassword: es["form.required"],
      password: es["form.passwordMin"].replace("{n}", "8"),
      passwordConfirm: es["form.passwordMismatch"],
    });
  });
});
