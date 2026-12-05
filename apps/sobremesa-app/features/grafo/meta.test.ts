import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { siteImage, siteOpenGraph } from "@/lib/site-meta";
import { graphMetadata } from "./meta";

describe("graphMetadata", () => {
  it("shares /grafo with the site's share image as a large card", () => {
    const meta = graphMetadata();
    expect(meta.alternates?.canonical).toBe("/grafo");
    expect(meta.openGraph).toMatchObject({
      siteName: siteOpenGraph.siteName,
      url: "/grafo",
      title: es["graph.title"],
      images: [siteImage],
    });
    expect(meta.twitter).toMatchObject({ card: "summary_large_image", images: [siteImage] });
  });
});
