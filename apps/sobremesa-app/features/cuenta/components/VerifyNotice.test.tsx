import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";
import { pb, PB_URL } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import { VerifyNotice } from "./VerifyNotice";

const record = (verified: boolean) => ({
  id: "u1",
  collectionId: "_pb_users_auth_",
  collectionName: "users",
  name: "Ana",
  email: "ana@ejemplo.mx",
  verified,
});

function renderNotice(verified: boolean) {
  signInAs({ id: "u1", name: "Ana" });
  server.use(
    http.get(`${PB_URL}/api/collections/users/records/u1`, () => HttpResponse.json(record(verified))),
  );
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <VerifyNotice />
    </QueryClientProvider>,
  );
}

afterEach(() => act(() => pb().authStore.clear()));

describe("VerifyNotice", () => {
  it("asks an unverified account to confirm its email and mails the link again", async () => {
    let body: unknown;
    server.use(
      http.post(`${PB_URL}/api/collections/users/request-verification`, async ({ request }) => {
        body = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderNotice(false);
    const notice = await screen.findByRole("region", { name: es["verify.title"] });
    expect(notice).toHaveTextContent(es["verify.notice"].replace("{email}", "ana@ejemplo.mx"));
    await userEvent.click(screen.getByRole("button", { name: es["verify.resend"] }));
    expect(await screen.findByRole("status")).toHaveTextContent(es["verify.resent"]);
    expect(body).toEqual({ email: "ana@ejemplo.mx" });
  });

  it("shows nothing to a verified account", async () => {
    const { container } = renderNotice(true);
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(container).toBeEmptyDOMElement();
  });

  it("shows nothing without a session", () => {
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <VerifyNotice />
      </QueryClientProvider>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
