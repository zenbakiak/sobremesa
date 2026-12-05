import { afterEach, describe, expect, it, vi } from "vitest";
import es from "@/messages/es.json";
import { siteFacebook, siteImage } from "./site-meta";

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

describe("siteFacebook", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is the fb:app_id of NEXT_PUBLIC_FACEBOOK_APP_ID", () => {
    vi.stubEnv("NEXT_PUBLIC_FACEBOOK_APP_ID", "1234567890");
    expect(siteFacebook()).toEqual({ appId: "1234567890" });
  });

  it("emits no tag without the variable, or with it empty (docker compose passes it empty)", () => {
    vi.stubEnv("NEXT_PUBLIC_FACEBOOK_APP_ID", undefined);
    expect(siteFacebook()).toBeUndefined();
    vi.stubEnv("NEXT_PUBLIC_FACEBOOK_APP_ID", " ");
    expect(siteFacebook()).toBeUndefined();
  });
});
