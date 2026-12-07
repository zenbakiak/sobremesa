import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import es from "@/messages/es.json";
import { AdminDrawer } from "./AdminDrawer";

// `confirmClose` (unsaved changes in the recipe drawer): Escape, a click outside and the close button ask first, and
// vaul must not start closing meanwhile, or it gives the page its pointer back while the panel is still open.
function renderDrawer(onClose = vi.fn()) {
  render(
    <AdminDrawer open onClose={onClose} title="Cabrito" description="d" confirmClose>
      <input aria-label="campo" />
    </AdminDrawer>,
  );
  return onClose;
}

const outside = () => {
  const overlay = document.querySelector("[data-vaul-overlay]");
  expect(overlay).not.toBeNull();
  // Radix waits for the click of a primary button before calling it "outside".
  fireEvent.pointerDown(overlay as Element, { pointerType: "mouse", button: 0 });
  fireEvent.click(overlay as Element);
};

describe("AdminDrawer", () => {
  for (const how of ["Escape", "the close button", "a click outside"] as const)
    it(`with confirmClose, ${how} asks without closing, and going on puts the focus back in the panel`, async () => {
      const user = userEvent.setup();
      const onClose = renderDrawer();
      const field = await screen.findByLabelText("campo");
      await user.click(field);
      if (how === "Escape") await user.keyboard("{Escape}");
      else if (how === "the close button")
        await user.click(screen.getByRole("button", { name: es["admin.close"] }));
      else {
        await new Promise((r) => setTimeout(r)); // Radix listens from the next tick
        outside();
      }
      const ask = await screen.findByRole("alertdialog");
      expect(ask).toHaveTextContent(es["admin.discardBody"]);
      expect(onClose).not.toHaveBeenCalled();
      expect(document.body.style.pointerEvents).not.toBe("auto");
      expect(document.querySelector("[data-vaul-drawer]")).toHaveAttribute("data-state", "open");

      await user.click(within(ask).getByRole("button", { name: es["admin.keepEditing"] }));
      await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
      // Where it was: the field, or the close button that was pressed.
      const back =
        how === "the close button" ? screen.getByRole("button", { name: es["admin.close"] }) : field;
      await waitFor(() => expect(back).toHaveFocus());
      expect(onClose).not.toHaveBeenCalled();
    });

  it("with confirmClose, «Descartar cambios» closes it", async () => {
    const user = userEvent.setup();
    const onClose = renderDrawer();
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    await user.click(await screen.findByRole("button", { name: es["admin.discard"] }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("without it, Escape closes at once", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <AdminDrawer open onClose={onClose} title="Cabrito" description="d">
        <input aria-label="campo" />
      </AdminDrawer>,
    );
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});
