import { describe, expect, it } from "vitest";
import { canModerate, canWrite } from "./roles";

describe("roles", () => {
  it("lets every role but reader write", () => {
    expect([canWrite("reader"), canWrite("author"), canWrite("editor"), canWrite("admin")]).toEqual([
      false,
      true,
      true,
      true,
    ]);
    expect(canWrite(undefined)).toBe(false);
  });

  it("lets only editors and admins moderate", () => {
    expect([
      canModerate("reader"),
      canModerate("author"),
      canModerate("editor"),
      canModerate("admin"),
    ]).toEqual([false, false, true, true]);
  });
});
