import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { PB_URL } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import es from "@/messages/es.json";
import { DeleteAccountRequest } from "./DeleteAccountRequest";

const url = `${PB_URL}/api/sobremesa/account/delete-request`;

function renderRequest() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DeleteAccountRequest email="ana@ejemplo.mx" />
    </QueryClientProvider>,
  );
}

async function confirm() {
  await userEvent.click(screen.getByRole("button", { name: es["deleteAccount.open"] }));
  await userEvent.click(screen.getByRole("button", { name: es["deleteAccount.send"] }));
}

describe("DeleteAccountRequest", () => {
  it("says the published work stays, signed «Invitadx»", () => {
    renderRequest();
    expect(screen.getByText(es["deleteAccount.body"])).toBeInTheDocument();
    expect(es["deleteAccount.body"]).toContain("Invitadx");
  });

  it("asks first: keeping the account sends nothing", async () => {
    let sent = false;
    server.use(
      http.post(url, () => {
        sent = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderRequest();
    await userEvent.click(screen.getByRole("button", { name: es["deleteAccount.open"] }));
    await userEvent.click(screen.getByRole("button", { name: es["deleteAccount.keep"] }));
    expect(sent).toBe(false);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("once confirmed, has the server mail the link and says where it went", async () => {
    let sent = 0;
    server.use(
      http.post(url, () => {
        sent++;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderRequest();
    await confirm();
    expect(await screen.findByRole("status")).toHaveTextContent(
      es["deleteAccount.sent"].replace("{email}", "ana@ejemplo.mx"),
    );
    expect(sent).toBe(1);
  });

  it("asks to wait when the mail was sent less than a minute ago", async () => {
    server.use(
      http.post(url, () => HttpResponse.json({ status: 429, message: "x", data: {} }, { status: 429 })),
    );
    renderRequest();
    await confirm();
    expect(await screen.findByRole("alert")).toHaveTextContent(es["deleteAccount.tooSoon"]);
  });
});
