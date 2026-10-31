import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useLive } from "./live";

vi.mock("./pb", () => ({
  pb: () => {
    throw new Error("no PocketBase client");
  },
}));

describe("useLive", () => {
  it("leaves the page working when there is no client to subscribe with", () => {
    const onChange = vi.fn();
    expect(() => renderHook(() => useLive([{ collection: "recipes" }], onChange)).unmount()).not.toThrow();
    expect(onChange).not.toHaveBeenCalled();
  });
});
