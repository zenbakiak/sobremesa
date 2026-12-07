import { act, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ConfigLayout from "@/app/(plataforma)/plataforma/configuracion/layout";
import { pb } from "@/lib/pb";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import { ConfigIndex } from "./ConfigIndex";

// /plataforma/configuracion (PRD-24): the index of the site's admin pages, by role. The server denies the rest.
afterEach(() => act(() => pb().authStore.clear()));

function renderIndex() {
  render(
    <ConfigLayout>
      <ConfigIndex />
    </ConfigLayout>,
  );
}

const cards = () =>
  within(screen.getByRole("navigation", { name: es["config.sections"] }))
    .getAllByRole("link")
    .map((a) => [a.querySelector("h2")?.textContent, a.getAttribute("href")]);

describe("/plataforma/configuracion", () => {
  it("shows an admin their role and the seven sections, each card a link with its description", () => {
    signInAs({ id: "u1", name: "Ana", role: "admin" });
    renderIndex();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(es["config.title"]);
    expect(screen.getByText(es["config.role.admin"])).toBeInTheDocument();
    expect(cards()).toEqual([
      [es["heroSlides.title"], "/plataforma/portada"],
      [es["faqAdmin.title"], "/plataforma/preguntas"],
      [es["legalAdmin.title"], "/plataforma/legales"],
      [es["taxonomyAdmin.title"], "/plataforma/taxonomia"],
      [es["mailAdmin.title"], "/plataforma/correos"],
      [es["admin.recipes.title"], "/plataforma/administracion/recetas"],
      [es["admin.users.title"], "/plataforma/administracion/usuarios"],
    ]);
    const mail = screen.getByRole("link", { name: new RegExp(es["mailAdmin.title"]) });
    expect(mail).toHaveTextContent(es["config.mail"]);
    expect(mail).toHaveTextContent(es["config.open"]);
  });

  it("shows a moderator (editor) their role and only Portada and Preguntas frecuentes", () => {
    signInAs({ id: "u1", name: "Ana", role: "editor" });
    renderIndex();
    expect(screen.getByText(es["config.role.editor"])).toBeInTheDocument();
    expect(cards()).toEqual([
      [es["heroSlides.title"], "/plataforma/portada"],
      [es["faqAdmin.title"], "/plataforma/preguntas"],
    ]);
  });

  it.each(["reader", "author"] as const)("tells a %s it is not for them, without any card", (role) => {
    signInAs({ id: "u1", name: "Ana", role });
    renderIndex();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(es["heroSlides.notAuthorized"]);
    expect(screen.getByText(es["config.notAuthorizedBody"])).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: es["config.sections"] })).not.toBeInTheDocument();
  });
});
