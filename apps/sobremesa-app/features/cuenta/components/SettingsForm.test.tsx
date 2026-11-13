import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { PB_URL } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import es from "@/messages/es.json";
import type { Account } from "../queries";
import { SettingsForm } from "./SettingsForm";

// jsdom has no EventSource for PocketBase realtime; remote changes are covered by remote.test.ts.
vi.mock("./useAccountLive", () => ({ useAccountLive: () => false }));
// Nor ResizeObserver, which Radix's Switch measures itself with.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const account = {
  id: "u1",
  collectionId: "_pb_users_auth_",
  collectionName: "users",
  email: "ana@ejemplo.mx",
  name: "Ana",
  emailVisibility: false,
  locale: "en",
  updated: "2026-11-07 10:00:00.000Z",
} as unknown as Account;

describe("SettingsForm", () => {
  it("has no language field", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SettingsForm account={account} />
      </QueryClientProvider>,
    );
    expect(screen.queryByLabelText("Idioma")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("saves only the email visibility, leaving the stored locale alone", async () => {
    let body: unknown;
    server.use(
      http.patch(`${PB_URL}/api/collections/users/records/u1`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...account, emailVisibility: true, updated: "2026-11-07 10:01:00.000Z" });
      }),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SettingsForm account={account} />
      </QueryClientProvider>,
    );
    await userEvent.click(screen.getByRole("switch", { name: es["settings.emailVisibility"] }));
    await userEvent.click(screen.getByRole("button", { name: es["form.save"] }));
    expect(await screen.findByRole("status")).toHaveTextContent(es["form.saved"]);
    expect(body).toEqual({ emailVisibility: true });
  });
});
