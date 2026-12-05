import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { siteImage } from "./site-meta";

describe("siteImage", () => {
  it("is the 1200×630 PNG of app/compartir.png, which link previews show, not the hero's WebP", () => {
    expect(siteImage).toEqual({
      url: "/compartir.png",
      type: "image/png",
      width: 1200,
      height: 630,
      alt: `${es["site.name"]} · ${es["site.tagline"]}`,
    });
  });
});
