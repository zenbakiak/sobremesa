import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";
import { pb, PB_URL } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import { VerifyEmail } from "./VerifyEmail";

const confirmUrl = `${PB_URL}/api/collections/users/confirm-verification`;

const renderPage = (token: string) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <VerifyEmail token={token} />
    </QueryClientProvider>,
  );

afterEach(() => act(() => pb().authStore.clear()));

describe("VerifyEmail", () => {
  it("confirms the token of the link once and leads a visitor to /entrar", async () => {
    const bodies: unknown[] = [];
    server.use(
      http.post(confirmUrl, async ({ request }) => {
        bodies.push(await request.json());
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderPage("tok123");
    expect(screen.getByRole("status")).toHaveTextContent(es["verify.checking"]);
    expect(await screen.findByText(es["verify.done"])).toBeInTheDocument();
    expect(bodies).toEqual([{ token: "tok123" }]);
    expect(screen.getByRole("link", { name: es["verify.toSignIn"] })).toHaveAttribute("href", "/entrar");
  });

  it("leads a signed-in person to their account", async () => {
    signInAs({ id: "u1", name: "Ana" });
    server.use(http.post(confirmUrl, () => new HttpResponse(null, { status: 204 })));
    renderPage("tok123");
    expect(await screen.findByRole("link", { name: es["verify.toAccount"] })).toHaveAttribute(
      "href",
      "/cuenta/perfil",
    );
  });

  it("says when the link is no good and lets a signed-in person ask for another mail", async () => {
    signInAs({ id: "u1", name: "Ana", email: "ana@ejemplo.mx" });
    let resent: unknown;
    server.use(
      http.post(confirmUrl, () =>
        HttpResponse.json({ status: 400, message: "Invalid token.", data: {} }, { status: 400 }),
      ),
      http.post(`${PB_URL}/api/collections/users/request-verification`, async ({ request }) => {
        resent = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderPage("caducado");
    expect(await screen.findByRole("alert")).toHaveTextContent(es["verify.invalid"]);
    await userEvent.click(screen.getByRole("button", { name: es["verify.resend"] }));
    expect(await screen.findByRole("status")).toHaveTextContent(es["verify.resent"]);
    expect(resent).toEqual({ email: "ana@ejemplo.mx" });
  });

  it("without a token sends nothing and says the link is no good", () => {
    renderPage("");
    expect(screen.getByRole("alert")).toHaveTextContent(es["verify.invalid"]);
    expect(screen.getByRole("link", { name: es["verify.toSignIn"] })).toBeInTheDocument();
  });
});
