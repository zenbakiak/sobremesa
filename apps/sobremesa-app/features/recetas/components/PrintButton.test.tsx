import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import es from "@/messages/es.json";
import { PrintButton } from "./PrintButton";

afterEach(() => vi.restoreAllMocks());

describe("PrintButton", () => {
  it("is named Imprimir receta and opens the browser's print dialog", async () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    render(<PrintButton />);
    await userEvent.click(screen.getByRole("button", { name: es["recipe.print"] }));
    expect(print).toHaveBeenCalledOnce();
  });
});
