// @vitest-environment node
import { describe, expect, it } from "vitest";
import { siteImage } from "@/lib/site-meta";
import { shareImage } from "./share-image";

describe("shareImage", () => {
  it("draws a PNG of the size siteImage announces", async () => {
    const res = shareImage();
    expect(res.headers.get("content-type")).toBe(siteImage.type);
    const png = Buffer.from(await res.arrayBuffer());
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    // The IHDR chunk: width and height right after the 8-byte signature and the chunk's length and type.
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([siteImage.width, siteImage.height]);
  });
});
