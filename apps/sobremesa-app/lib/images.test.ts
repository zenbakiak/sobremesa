import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IMAGE_MAX_BYTES, imageProblem, prepareImage } from "./images";

// jsdom has no canvas: the library is faked, it answers `out` bytes of the asked type (PNG for one it can't write).
const compress = vi.hoisted(() => vi.fn());
vi.mock("browser-image-compression", () => ({ default: compress }));

const MB = 1024 * 1024;
const file = (bytes: number, type = "image/jpeg", name = "foto.jpg") =>
  new File([new Uint8Array(bytes)], name, { type });

function writes(out: number, supports = ["image/webp", "image/jpeg"]) {
  compress.mockImplementation(async (_file: File, { fileType }: { fileType: string }) =>
    supports.includes(fileType)
      ? new File([new Uint8Array(out)], "x", { type: fileType })
      : new File([new Uint8Array(out)], "x", { type: "image/png" }),
  );
}

/** The decoded size of the original, read only when the result isn't smaller. */
function sized(width: number, height: number) {
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn(async () => ({ width, height, close: () => {} })),
  );
}

beforeEach(() => {
  compress.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

describe("imageProblem", () => {
  it("refuses what is not a JPG, PNG or WebP and an original over 25 MB", () => {
    expect(imageProblem(file(10, "image/gif", "a.gif"))).toMatch(/JPG, PNG o WebP/);
    expect(imageProblem(file(10, "image/heic", "a.heic"))).toMatch(/JPG, PNG o WebP/);
    expect(imageProblem(file(25 * MB + 1))).toMatch(/25 MB/);
    expect(imageProblem(file(6 * MB))).toBeUndefined();
    expect(imageProblem(file(10, "image/png", "a.png"))).toBeUndefined();
    expect(imageProblem(file(10, "image/webp", "a.webp"))).toBeUndefined();
  });
});

describe("prepareImage", () => {
  it("asks for 2000 px, 1.8 MB and WebP, with the worker served by the app", async () => {
    writes(900_000);
    const out = await prepareImage(file(5 * MB, "image/jpeg", "platillo.jpeg"));
    expect(compress).toHaveBeenCalledTimes(1);
    const options = compress.mock.calls[0][1];
    expect(options).toMatchObject({
      maxWidthOrHeight: 2000,
      maxSizeMB: 1.8,
      fileType: "image/webp",
      initialQuality: 0.8,
      libURL: `${location.origin}/vendor/browser-image-compression.js`,
    });
    expect(options).not.toHaveProperty("preserveExif");
    expect(out).toMatchObject({ name: "platillo.webp", type: "image/webp", size: 900_000 });
    expect(1.8 * MB).toBeLessThan(IMAGE_MAX_BYTES);
  });

  it("asks for 800 px for the avatar", async () => {
    writes(100_000);
    await prepareImage(file(3 * MB), { maxSide: 800 });
    expect(compress.mock.calls[0][1]).toMatchObject({ maxWidthOrHeight: 800 });
  });

  it("falls back to JPEG where the browser can't write WebP", async () => {
    writes(700_000, ["image/jpeg"]);
    const out = await prepareImage(file(4 * MB, "image/png", "receta.png"));
    expect(compress.mock.calls.map((c) => c[1].fileType)).toEqual(["image/webp", "image/jpeg"]);
    expect(out).toMatchObject({ name: "receta.jpg", type: "image/jpeg" });
  });

  it("gives back a small original when the result isn't smaller and it wasn't resized", async () => {
    writes(80_000);
    sized(800, 600);
    const original = file(60_000);
    expect(await prepareImage(original)).toBe(original);
  });

  it("keeps the result of an original that had to be resized, even if it isn't smaller", async () => {
    writes(80_000);
    sized(4000, 3000);
    const out = await prepareImage(file(60_000));
    expect(out).toMatchObject({ name: "foto.webp", size: 80_000 });
  });

  it("throws a useful error when the image can't be read", async () => {
    compress.mockRejectedValue(new Error("decode failed"));
    await expect(prepareImage(file(10, "image/jpeg", "rota.jpg"))).rejects.toThrow(
      /could not read "rota.jpg"/,
    );
  });
});
