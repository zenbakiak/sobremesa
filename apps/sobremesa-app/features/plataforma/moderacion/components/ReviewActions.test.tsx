import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Toaster } from "@/components/ui/sonner";
import es from "@/messages/es.json";
import { ReviewActions } from "./ReviewActions";

const { push, approve, sendBack, track } = vi.hoisted(() => ({
  push: vi.fn(),
  approve: vi.fn(),
  sendBack: vi.fn(),
  track: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("../queries", () => ({ approve, sendBack }));
vi.mock("@/lib/analytics", () => ({ track }));

beforeEach(() => vi.clearAllMocks());

function renderActions() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
      <ReviewActions kind="notes" id="n1" title="Caldo" />
      <Toaster />
    </QueryClientProvider>,
  );
}

const dialog = () => within(screen.getByRole("alertdialog"));

// The decision flows themselves are tested through ReviewRecipe; here, what reaches analytics.
describe("ReviewActions", () => {
  it("counts an approval with the kind of content", async () => {
    approve.mockResolvedValue({});
    renderActions();
    await userEvent.click(screen.getByRole("button", { name: es["moderation.approve"] }));
    await userEvent.click(dialog().getByRole("button", { name: es["moderation.approveConfirm"] }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/plataforma/moderacion/memorias"));
    expect(track.mock.calls).toEqual([
      ["moderation_decision_completed", { content_kind: "notes", decision: "approved" }],
    ]);
  });

  it("counts a send-back without the note", async () => {
    sendBack.mockResolvedValue({});
    renderActions();
    await userEvent.click(screen.getByRole("button", { name: es["moderation.sendBack"] }));
    await userEvent.type(dialog().getByLabelText(es["moderation.note"]), "Falta la foto.");
    await userEvent.click(dialog().getByRole("button", { name: es["moderation.sendBackConfirm"] }));
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(sendBack).toHaveBeenCalledWith("notes", "n1", "Falta la foto.");
    expect(track.mock.calls).toEqual([
      ["moderation_decision_completed", { content_kind: "notes", decision: "sent_back" }],
    ]);
  });

  it("counts nothing when the server refuses", async () => {
    approve.mockRejectedValue(new Error("Sin permiso."));
    renderActions();
    await userEvent.click(screen.getByRole("button", { name: es["moderation.approve"] }));
    await userEvent.click(dialog().getByRole("button", { name: es["moderation.approveConfirm"] }));
    expect(await screen.findByText("Sin permiso.")).toBeInTheDocument();
    expect(track).not.toHaveBeenCalled();
  });
});
