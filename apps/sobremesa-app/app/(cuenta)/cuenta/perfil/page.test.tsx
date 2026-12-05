import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import ProfilePage from "./page";

describe("/cuenta/perfil", () => {
  it("offers «Configurar cuenta» beside the title, to the account settings (PRD-24)", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ProfilePage />
      </QueryClientProvider>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(es["profile.title"]);
    expect(screen.getByRole("link", { name: es["account.configureAccount"] })).toHaveAttribute(
      "href",
      "/cuenta/configuracion",
    );
    expect(es["settings.title"]).toBe(es["account.configureAccount"]);
  });
});
