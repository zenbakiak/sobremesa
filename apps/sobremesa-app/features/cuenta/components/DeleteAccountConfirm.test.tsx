import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pb, PB_URL } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import { DeleteAccountConfirm } from "./DeleteAccountConfirm";

const url = `${PB_URL}/api/sobremesa/account/delete`;

function renderPage(token: string, queryClient = new QueryClient()) {
  render(
    <QueryClientProvider client={queryClient}>
      <DeleteAccountConfirm token={token} />
    </QueryClientProvider>,
  );
  return queryClient;
}

const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("@/lib/analytics", () => ({ track }));
beforeEach(() => track.mockClear());
afterEach(() => act(() => pb().authStore.clear()));

describe("DeleteAccountConfirm", () => {
  it("cancels nothing until the explicit confirmation, then signs out and says goodbye", async () => {
    signInAs({ id: "u1", name: "Ana" });
    let body: unknown;
    server.use(
      http.post(url, async ({ request }) => {
        body = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const queryClient = renderPage("tok123");
    queryClient.setQueryData(["users", "u1"], { bio: "privada" });
    expect(screen.getByText(es["accountDelete.body"])).toBeInTheDocument();
    expect(body).toBeUndefined();

    await userEvent.click(screen.getByRole("button", { name: es["accountDelete.confirm"] }));
    expect(await screen.findByRole("status")).toHaveTextContent(es["accountDelete.done"]);
    expect(body).toEqual({ token: "tok123" });
    expect(pb().authStore.isValid).toBe(false);
    expect(track.mock.calls).toEqual([["account_deleted"]]);
    expect(queryClient.getQueryData(["users", "u1"])).toBeUndefined();
    expect(screen.getByRole("link", { name: es["accountDelete.home"] })).toHaveAttribute("href", "/");
  });

  it("says when the link is altered, expired or used, and keeps the session", async () => {
    signInAs({ id: "u1", name: "Ana" });
    server.use(
      http.post(url, () =>
        HttpResponse.json(
          { status: 400, message: "El enlace no es válido, caducó o ya se usó.", data: {} },
          { status: 400 },
        ),
      ),
    );
    renderPage("usado");
    await userEvent.click(screen.getByRole("button", { name: es["accountDelete.confirm"] }));
    expect(await screen.findByRole("alert")).toHaveTextContent(es["accountDelete.invalid"]);
    expect(pb().authStore.isValid).toBe(true);
    expect(track).not.toHaveBeenCalled();
  });

  it("without a token offers no button", () => {
    renderPage("");
    expect(screen.getByRole("alert")).toHaveTextContent(es["accountDelete.invalid"]);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
