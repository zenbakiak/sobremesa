import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { pb } from "@/lib/pb";
import type { Permission } from "@/lib/roles";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import { ReaderNotice } from "./ReaderNotice";
import { RequireRole } from "./RequireRole";

afterEach(() => act(() => pb().authStore.clear()));

function renderGate(allow: Permission) {
  render(
    <RequireRole allow={allow} fallback={<ReaderNotice />}>
      <p>formulario</p>
    </RequireRole>,
  );
}

describe("RequireRole", () => {
  it("shows a reader that they can't publish, without the page", () => {
    signInAs({ id: "u1", name: "Ana", role: "reader" });
    renderGate("write");
    expect(screen.getByRole("heading", { name: es["platform.readerTitle"] })).toBeInTheDocument();
    expect(screen.queryByText("formulario")).not.toBeInTheDocument();
  });

  it("shows the page to an author", () => {
    signInAs({ id: "u1", name: "Ana", role: "author" });
    renderGate("write");
    expect(screen.getByText("formulario")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: es["platform.readerTitle"] })).not.toBeInTheDocument();
  });

  it("keeps an editor-only page from an author", () => {
    signInAs({ id: "u1", name: "Ana", role: "author" });
    renderGate("moderate");
    expect(screen.queryByText("formulario")).not.toBeInTheDocument();
  });

  it("renders nothing without a session (RequireSession redirects)", () => {
    const { container } = render(
      <RequireRole allow="write" fallback="no">
        sí
      </RequireRole>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
