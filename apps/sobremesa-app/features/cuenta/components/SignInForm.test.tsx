import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PB_URL } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import es from "@/messages/es.json";
import { SignInForm } from "./SignInForm";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const answer = (status: number, data: object = {}) =>
  server.use(
    http.post(`${PB_URL}/api/collections/users/auth-with-password`, () =>
      HttpResponse.json({ status, message: "Failed.", data }, { status }),
    ),
  );
const suspended = { account: { code: "account_suspended", message: "Tu cuenta está suspendida." } };

beforeEach(() => {
  server.use(
    http.get(`${PB_URL}/api/collections/users/auth-methods`, () =>
      HttpResponse.json({ oauth2: { enabled: false, providers: [] } }),
    ),
  );
});
afterEach(() => vi.unstubAllEnvs());

async function signIn() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SignInForm next="/" />
    </QueryClientProvider>,
  );
  await userEvent.type(screen.getByLabelText(es["auth.email"]), "ana@ejemplo.mx");
  await userEvent.type(screen.getByLabelText(es["auth.password"]), "una-contraseña");
  await userEvent.click(screen.getByRole("button", { name: es["auth.submitSignIn"] }));
  return screen.findByRole("alert");
}

describe("SignInForm", () => {
  it("tells a suspended person to write to the contact address, with a link to it", async () => {
    vi.stubEnv("NEXT_PUBLIC_CONTACT_EMAIL", "prueba@ejemplo.org");
    answer(403, suspended);
    expect(await signIn()).toHaveTextContent(es["auth.suspended"].replace("{email}", "prueba@ejemplo.org"));
    expect(screen.getByRole("link", { name: "prueba@ejemplo.org" })).toHaveAttribute(
      "href",
      "mailto:prueba@ejemplo.org",
    );
  });

  it("says it without an address when none is configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_CONTACT_EMAIL", "");
    answer(403, suspended);
    expect(await signIn()).toHaveTextContent(es["auth.suspendedNoContact"]);
    expect(screen.queryByRole("link", { name: /@/ })).not.toBeInTheDocument();
  });

  it("keeps the usual answer for a wrong password", async () => {
    answer(400);
    expect(await signIn()).toHaveTextContent(es["auth.wrongCredentials"]);
  });

  it("keeps the generic error for any other 403", async () => {
    answer(403);
    expect(await signIn()).toHaveTextContent(es["form.unexpected"]);
  });
});
