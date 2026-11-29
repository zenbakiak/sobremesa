import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PB_URL } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import es from "@/messages/es.json";
import { ResetForm } from "./ResetForm";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const url = `${PB_URL}/api/collections/users/confirm-password-reset`;

async function fill(password: string, confirm = password) {
  await userEvent.type(screen.getByLabelText(es["settings.newPassword"]), password);
  await userEvent.type(screen.getByLabelText(es["settings.passwordConfirm"]), confirm);
  await userEvent.click(screen.getByRole("button", { name: es["reset.submit"] }));
}

beforeEach(() => push.mockReset());

describe("ResetForm", () => {
  it("sends the token with the new password twice, then goes to /entrar", async () => {
    let body: unknown;
    server.use(
      http.post(url, async ({ request }) => {
        body = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    render(<ResetForm token="tok123" />);
    await fill("nueva-clave-1");
    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/entrar?restablecida=1"));
    expect(body).toEqual({ token: "tok123", password: "nueva-clave-1", passwordConfirm: "nueva-clave-1" });
  });

  it("checks the length and that both match before sending", async () => {
    let sent = false;
    server.use(
      http.post(url, () => {
        sent = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    render(<ResetForm token="tok123" />);
    await fill("corta");
    expect(await screen.findByText(es["form.passwordMin"].replace("{n}", "8"))).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText(es["settings.newPassword"]));
    await userEvent.clear(screen.getByLabelText(es["settings.passwordConfirm"]));
    await fill("nueva-clave-1", "otra-clave-22");
    expect(await screen.findByText(es["form.passwordMismatch"])).toBeInTheDocument();
    expect(sent).toBe(false);
  });

  it("says the link is no good when the server refuses the token, and offers another", async () => {
    server.use(
      http.post(url, () =>
        HttpResponse.json(
          {
            status: 400,
            message: "Failed",
            data: { token: { code: "validation_invalid_token", message: "x" } },
          },
          { status: 400 },
        ),
      ),
    );
    render(<ResetForm token="caducado" />);
    await fill("nueva-clave-1");
    expect(await screen.findByRole("alert")).toHaveTextContent(es["reset.invalid"]);
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: es["reset.again"] })).toHaveAttribute("href", "/recuperar");
  });

  it("without a token shows no form, only the way to ask for a link", () => {
    render(<ResetForm token="" />);
    expect(screen.getByRole("alert")).toHaveTextContent(es["reset.invalid"]);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: es["reset.again"] })).toHaveAttribute("href", "/recuperar");
  });
});
