import { describe, expect, it } from "vitest";
import { canAdmin, canModerate, canWrite } from "./roles";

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

  it("lets only admins manage the site", () => {
    expect([canAdmin("reader"), canAdmin("author"), canAdmin("editor"), canAdmin("admin")]).toEqual([
      false,
      false,
      false,
      true,
    ]);
    expect(canAdmin(undefined)).toBe(false);
  });
});
