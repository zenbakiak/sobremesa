import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("joins conditional classes", () => {
    expect(cn("p-2", false && "hidden", { italic: true, bold: false })).toBe("p-2 italic");
  });

  it("lets the later Tailwind class win a conflict", () => {
    expect(cn("p-2 text-foreground", "p-4", "text-primary")).toBe("p-4 text-primary");
  });
});
