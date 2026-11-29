import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { PB_URL } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import es from "@/messages/es.json";
import { RecoverForm } from "./RecoverForm";

const url = `${PB_URL}/api/collections/users/request-password-reset`;

async function ask(email: string) {
  render(<RecoverForm />);
  await userEvent.type(screen.getByLabelText(es["auth.email"]), email);
  await userEvent.click(screen.getByRole("button", { name: es["recover.submit"] }));
}

describe("RecoverForm", () => {
  it("asks PocketBase for the link and answers with the neutral notice", async () => {
    let body: unknown;
    server.use(
      http.post(url, async ({ request }) => {
        body = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await ask("ana@ejemplo.mx");
    expect(await screen.findByRole("status")).toHaveTextContent(es["recover.sent"]);
    expect(body).toEqual({ email: "ana@ejemplo.mx" });
  });

  it("says exactly the same for an address without an account (no enumeration)", async () => {
    server.use(http.post(url, () => new HttpResponse(null, { status: 204 })));
    await ask("nadie@ejemplo.mx");
    expect(await screen.findByRole("status")).toHaveTextContent(es["recover.sent"]);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("checks the address before sending", async () => {
    let sent = false;
    server.use(
      http.post(url, () => {
        sent = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await ask("no-es-correo");
    expect(await screen.findByText(es["form.emailInvalid"])).toBeInTheDocument();
    expect(sent).toBe(false);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("says when the server can't be reached, without the notice", async () => {
    server.use(http.post(url, () => HttpResponse.error()));
    await ask("ana@ejemplo.mx");
    expect(await screen.findByRole("alert")).toHaveTextContent(es["form.offline"]);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("leads back to /entrar", () => {
    render(<RecoverForm />);
    expect(screen.getByRole("link", { name: es["recover.back"] })).toHaveAttribute("href", "/entrar");
  });
});
