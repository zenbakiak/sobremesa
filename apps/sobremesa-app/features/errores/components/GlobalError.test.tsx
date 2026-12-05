import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import es from "@/messages/es.json";
import { GlobalError } from "./GlobalError";

const { reportError } = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock("@/lib/analytics", () => ({ reportError }));

describe("GlobalError", () => {
  it("reports the error once and lets the person try again", async () => {
    const error = new Error("boom");
    const retry = vi.fn();
    render(<GlobalError error={error} retry={retry} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(es["globalError.title"]);
    expect(reportError.mock.calls).toEqual([[error]]);
    await userEvent.click(screen.getByRole("button", { name: es["globalError.retry"] }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
