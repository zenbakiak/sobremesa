import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import MailAdminLayout from "@/app/(plataforma)/plataforma/correos/layout";
import { pb } from "@/lib/pb";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";

// /plataforma/correos shows the layout picker to admins only (the server denies the rest anyway).
afterEach(() => act(() => pb().authStore.clear()));

const page = <p>selector de plantilla</p>;

describe("/plataforma/correos", () => {
  it("shows the layout picker to an admin", () => {
    signInAs({ id: "u1", name: "Ana", role: "admin" });
    render(<MailAdminLayout>{page}</MailAdminLayout>);
    expect(screen.getByText("selector de plantilla")).toBeInTheDocument();
  });

  it.each(["reader", "author", "editor"] as const)(
    "tells an %s it is for admins, without the picker",
    (role) => {
      signInAs({ id: "u1", name: "Ana", role });
      render(<MailAdminLayout>{page}</MailAdminLayout>);
      expect(screen.queryByText("selector de plantilla")).not.toBeInTheDocument();
      expect(screen.getByRole("heading", { name: es["heroSlides.notAuthorized"] })).toBeInTheDocument();
      expect(screen.getByText(es["mailAdmin.notAuthorizedBody"])).toBeInTheDocument();
    },
  );
});
