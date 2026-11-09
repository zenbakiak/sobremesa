import { describe, expect, it, vi } from "vitest";
import { type Codec, compressPhoto, fitWithin, PHOTO_MAX_BYTES, photoProblem } from "./compress";

const file = (bytes: number, type = "image/jpeg", name = "foto.jpg") =>
  new File([new Uint8Array(bytes)], name, { type });

/** A fake canvas: decodes to the given size and encodes to `out` bytes of the asked type (or PNG, unsupported). */
function codec(width: number, height: number, out: number, supports = ["image/webp", "image/jpeg"]) {
  const close = vi.fn();
  const encode = vi.fn<Codec["encode"]>(async (_img, _w, _h, type) =>
    supports.includes(type) ? new Blob([new Uint8Array(out)], { type }) : new Blob([], { type: "image/png" }),
  );
  return { close, encode, codec: { decode: async () => ({ width, height, close }), encode } };
}

describe("photoProblem", () => {
  it("rejects a file over 2 MB or that is not a JPG, PNG or WebP image", () => {
    expect(photoProblem(file(PHOTO_MAX_BYTES + 1))).toMatch(/2 MB/);
    expect(photoProblem(file(10, "image/gif", "a.gif"))).toMatch(/JPG, PNG o WebP/);
    expect(photoProblem(file(PHOTO_MAX_BYTES))).toBeUndefined();
  });
});

describe("fitWithin", () => {
  it("fits the longest side within 2000 px and never enlarges", () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 2000, height: 1500 });
    expect(fitWithin(1000, 3000)).toEqual({ width: 667, height: 2000 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });
});

describe("compressPhoto", () => {
  it("resizes a large photo and encodes it as WebP before it is uploaded", async () => {
    const fake = codec(4000, 3000, 300_000);
    const out = await compressPhoto(file(1_800_000), fake.codec);
    expect(fake.encode).toHaveBeenCalledWith(expect.anything(), 2000, 1500, "image/webp", 0.8);
    expect(out).toMatchObject({ name: "foto.webp", type: "image/webp", size: 300_000 });
    expect(fake.close).toHaveBeenCalled();
  });

  it("falls back to JPEG where the browser can't write WebP", async () => {
    const fake = codec(3000, 3000, 200_000, ["image/jpeg"]);
    const out = await compressPhoto(file(1_000_000, "image/png", "receta.png"), fake.codec);
    expect(out).toMatchObject({ name: "receta.jpg", type: "image/jpeg" });
  });

  it("keeps a small photo that would not get smaller", async () => {
    const original = file(50_000);
    expect(await compressPhoto(original, codec(800, 600, 60_000).codec)).toBe(original);
  });
});
