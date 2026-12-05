import type { LegalPage } from "@sobremesa/shared";
import { describe, expect, it, vi } from "vitest";
import es from "@/messages/es.json";
import { siteImage, siteOpenGraph } from "@/lib/site-meta";
import { legalDate, legalMetadata } from "./legal";

// The machine's zone, far from Monterrey's (UTC+9 vs UTC-6), before legal.ts makes its formatter: the dates below
// change day between the two, so a formatter that drops Monterrey's zone fails here on any machine.
vi.hoisted(() => {
  process.env.TZ = "Asia/Tokyo";
});

const legal = (over: Partial<LegalPage> = {}): LegalPage => ({
  id: "l1",
  collectionId: "sm_legal_pages",
  collectionName: "legal_pages",
  slug: "aviso-de-privacidad",
  title: "Aviso de privacidad",
  body: "## Quiénes somos\n\nEl **LabNL** cuida tus [datos](https://ejemplo.mx).",
  author: "",
  created: "2026-11-28 10:00:00.000Z",
  updated: "2026-12-01 05:30:00.000Z",
  ...over,
});

describe("legalDate", () => {
  it("prints the day in Monterrey's time, whatever the machine's zone, from PocketBase's format", () => {
    // 05:30 UTC is still the night before in Monterrey (UTC-6), already the afternoon of the 1st in Tokyo.
    expect(legalDate("2026-12-01 05:30:00.000Z")).toBe("30 de noviembre de 2026");
    // 20:00 UTC is still the 1st in Monterrey, already the 2nd in Tokyo.
    expect(legalDate("2026-12-01 20:00:00.000Z")).toBe("1 de diciembre de 2026");
  });

  it("is empty for a missing or unreadable date", () => {
    expect(legalDate("")).toBe("");
    expect(legalDate("ayer")).toBe("");
  });
});

describe("legalMetadata", () => {
  it("titles the page, describes it with its text in plain words and keeps the site's share fields", () => {
    const meta = legalMetadata(legal());
    expect(meta.title).toBe("Aviso de privacidad");
    expect(meta.description).toBe("Quiénes somos El LabNL cuida tus datos.");
    expect(meta.alternates?.canonical).toBe("/aviso-de-privacidad");
    expect(meta.openGraph).toMatchObject({
      siteName: siteOpenGraph.siteName,
      locale: siteOpenGraph.locale,
      url: "/aviso-de-privacidad",
      images: [siteImage],
    });
    expect(meta.twitter).toMatchObject({
      card: "summary_large_image",
      title: "Aviso de privacidad",
      images: [siteImage],
    });
  });

  it("falls back to the site's description when the page has no text yet", () => {
    expect(legalMetadata(legal({ body: "" })).description).toBe(es["site.description"]);
  });

  it("keeps a missing page out of search engines", () => {
    expect(legalMetadata(null)).toEqual({ title: es["notFound.metaTitle"], robots: { index: false } });
  });
});
