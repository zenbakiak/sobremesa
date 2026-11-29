import { describe, expect, it } from "vitest";
import type { PublicProfile } from "@sobremesa/shared";
import { siteOpenGraph } from "@/lib/site-meta";
import es from "@/messages/es.json";
import { profileMetadata } from "./meta";

const profile = (over: Partial<PublicProfile> = {}): PublicProfile => ({
  id: "u1",
  name: "Mariana Ortega",
  avatar: "foto.jpg",
  bio: "Cocinera de Linares.\nGuardo las recetas de mi familia.",
  recipes: 3,
  likes: 20,
  show_favorites: true,
  ...over,
});

describe("profileMetadata", () => {
  it("shares the name, the bio on one line and the photo, keeping the site's Open Graph fields", () => {
    const meta = profileMetadata(profile(), "recipes", 1);
    expect(meta.title).toBe("Mariana Ortega");
    expect(meta.description).toBe("Cocinera de Linares. Guardo las recetas de mi familia.");
    expect(meta.alternates?.canonical).toBe("/perfil/u1");
    expect(meta.openGraph).toMatchObject({
      siteName: siteOpenGraph.siteName,
      locale: siteOpenGraph.locale,
      url: "/perfil/u1",
      title: "Mariana Ortega",
      images: [{ url: expect.stringContaining("/api/files/_pb_users_auth_/u1/foto.jpg") }],
    });
    expect(meta.twitter).toMatchObject({ title: "Mariana Ortega" });
  });

  it("cuts a long bio and falls back to a line of its own without one, and has no image without a photo", () => {
    const long = profileMetadata(profile({ bio: "palabra ".repeat(60) }), "recipes", 1);
    expect(String(long.description).length).toBeLessThanOrEqual(160);
    expect(String(long.description).endsWith("…")).toBe(true);
    const bare = profileMetadata(profile({ bio: "", avatar: "" }), "recipes", 1);
    expect(bare.description).toBe(es["perfil.description"].replace("{name}", "Mariana Ortega"));
    expect(bare.openGraph).not.toHaveProperty("images", expect.anything());
  });

  it("names the section and points every page to the section's first one", () => {
    const meta = profileMetadata(profile(), "memories", 3);
    expect(meta.title).toBe("Memorias de Mariana Ortega · página 3");
    expect(meta.alternates?.canonical).toBe("/perfil/u1/memorias");
    expect(profileMetadata(profile(), "favorites", 2).alternates?.canonical).toBe("/perfil/u1/favoritos");
    expect(profileMetadata(profile(), "recipes", 2).alternates?.canonical).toBe("/perfil/u1");
  });
});
