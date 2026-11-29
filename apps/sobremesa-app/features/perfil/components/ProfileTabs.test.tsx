import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import type { ProfileSection } from "../params";
import { ProfileTabs } from "./ProfileTabs";

describe("ProfileTabs", () => {
  it("links each section and marks only the current one", () => {
    const cases: [ProfileSection, string][] = [
      ["recipes", es["perfil.section.recipes"]],
      ["memories", es["perfil.section.memories"]],
      ["favorites", es["perfil.section.favorites"]],
    ];
    for (const [active, name] of cases) {
      const { unmount } = render(<ProfileTabs id="u1" active={active} />);
      const nav = screen.getByRole("navigation", { name: es["perfil.sections"] });
      const links = within(nav).getAllByRole("link");
      expect(links.map((a) => a.getAttribute("href"))).toEqual([
        "/perfil/u1",
        "/perfil/u1/memorias",
        "/perfil/u1/favoritos",
      ]);
      expect(within(nav).getByRole("link", { name })).toHaveAttribute("aria-current", "page");
      expect(links.filter((a) => a.getAttribute("aria-current"))).toHaveLength(1);
      unmount();
    }
  });
});
