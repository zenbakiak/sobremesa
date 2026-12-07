import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminLayout from "@/app/(plataforma)/plataforma/administracion/layout";
import AdminRecipesPage from "@/app/(plataforma)/plataforma/administracion/recetas/page";
import AdminUsersPage from "@/app/(plataforma)/plataforma/administracion/usuarios/page";
import MailAdminLayout from "@/app/(plataforma)/plataforma/correos/layout";
import MailAdminPage from "@/app/(plataforma)/plataforma/correos/page";
import LegalAdminLayout from "@/app/(plataforma)/plataforma/legales/layout";
import LegalAdminPage from "@/app/(plataforma)/plataforma/legales/page";
import HeroSlidesLayout from "@/app/(plataforma)/plataforma/portada/layout";
import HeroSlidesPage from "@/app/(plataforma)/plataforma/portada/page";
import FaqAdminLayout from "@/app/(plataforma)/plataforma/preguntas/layout";
import FaqAdminPage from "@/app/(plataforma)/plataforma/preguntas/page";
import TaxonomyAdminLayout from "@/app/(plataforma)/plataforma/taxonomia/layout";
import TaxonomyAdminPage from "@/app/(plataforma)/plataforma/taxonomia/page";
import { pb } from "@/lib/pb";
import { permissions } from "@/lib/roles";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import { configSections } from "./sections";

// The sections of the Configuración index (PRD-24): each page's own gate matches its card, and each page links back.
vi.mock("@/features/plataforma/portada/components/SlidesView", () => ({ SlidesView: () => null }));
vi.mock("@/features/plataforma/preguntas/components/FaqsView", () => ({ FaqsView: () => null }));
vi.mock("@/features/plataforma/legales/components/LegalPagesView", () => ({ LegalPagesView: () => null }));
vi.mock("@/features/plataforma/taxonomia/components/TaxonomyAdmin", () => ({ TaxonomyAdmin: () => null }));
vi.mock("@/features/plataforma/administracion/components/RecipesAdmin", () => ({ RecipesAdmin: () => null }));
vi.mock("@/features/plataforma/administracion/components/UsersAdmin", () => ({ UsersAdmin: () => null }));
vi.mock("@/features/plataforma/correos/components/MailSettingsView", () => ({
  MailSettingsView: () => null,
}));

afterEach(() => act(() => pb().authStore.clear()));

const pages = {
  "/plataforma/portada": [HeroSlidesLayout, HeroSlidesPage],
  "/plataforma/preguntas": [FaqAdminLayout, FaqAdminPage],
  "/plataforma/legales": [LegalAdminLayout, LegalAdminPage],
  "/plataforma/taxonomia": [TaxonomyAdminLayout, TaxonomyAdminPage],
  "/plataforma/correos": [MailAdminLayout, MailAdminPage],
  "/plataforma/administracion/recetas": [AdminLayout, AdminRecipesPage],
  "/plataforma/administracion/usuarios": [AdminLayout, AdminUsersPage],
} as const;
/** A page as rendered by Next: the admin tables read their (empty here) search params. */
const element = (Page: (props: { searchParams: Promise<object> }) => unknown) =>
  Page({ searchParams: Promise.resolve({}) }) as Promise<React.ReactNode> | React.ReactNode;

describe.each(configSections)("$href", ({ href, allow }) => {
  const [Layout, Page] = pages[href as keyof typeof pages];

  it.each(["reader", "author", "editor", "admin"] as const)(
    "lets in an %s only if its card shows",
    (role) => {
      signInAs({ id: "u1", name: "Ana", role });
      render(
        <Layout>
          <p>sección</p>
        </Layout>,
      );
      expect(!!screen.queryByText("sección")).toBe(permissions[allow](role));
    },
  );

  it("links back to the Configuración index", async () => {
    render(await element(Page as Parameters<typeof element>[0]));
    expect(screen.getByRole("link", { name: es["config.back"] })).toHaveAttribute(
      "href",
      "/plataforma/configuracion",
    );
  });
});

describe("configSections", () => {
  it("opens Portada and Preguntas frecuentes to moderators, the rest to admins only", () => {
    const editor = configSections.filter((s) => permissions[s.allow]("editor")).map((s) => s.href);
    expect(editor).toEqual(["/plataforma/portada", "/plataforma/preguntas"]);
    expect(configSections.filter((s) => permissions[s.allow]("admin"))).toHaveLength(7);
  });
});
