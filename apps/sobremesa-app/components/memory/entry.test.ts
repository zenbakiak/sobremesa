import { describe, expect, it } from "vitest";
import {
  embedThumb,
  entryDate,
  entryKind,
  entryTape,
  entryTilt,
  formatDuration,
  mediaSrc,
  wrapIndex,
} from "./entry";

describe("entryDate", () => {
  it("reads PocketBase's date in Monterrey's time, with the year only in the viewer", () => {
    expect(entryDate("2026-11-10 18:03:12.511Z")).toBe("10 de noviembre");
    expect(entryDate("2026-11-10 18:03:12.511Z", true)).toBe("10 de noviembre de 2026");
    // 03:00 UTC is still the evening before in Monterrey.
    expect(entryDate("2026-11-10 03:00:00.000Z")).toBe("9 de noviembre");
  });

  it("is empty for a missing or unreadable date", () => {
    expect(entryDate("")).toBe("");
    expect(entryDate("ayer")).toBe("");
  });
});

describe("entryTilt", () => {
  it("is the same for an id every time and stays between −1.5 and 1.4 degrees", () => {
    expect(entryTilt("k3m9xq2v7t1pzab")).toBe(entryTilt("k3m9xq2v7t1pzab"));
    const ids = Array.from({ length: 200 }, (_, i) => `nota${i}xxxxxxxxxx`);
    const tilts = ids.map(entryTilt);
    expect(Math.min(...tilts)).toBeGreaterThanOrEqual(-1.5);
    expect(Math.max(...tilts)).toBeLessThanOrEqual(1.4);
    expect(new Set(tilts).size).toBeGreaterThan(10);
  });
});

describe("entryKind and entryTape", () => {
  it("reads an older note without kind as a memory", () => {
    expect(entryKind({ kind: "" })).toBe("memory");
    expect(entryKind({ kind: "audio" })).toBe("audio");
  });

  it("puts orange tape on memories and poems, blue on the rest", () => {
    expect(["memory", "poem", "story"].map((k) => entryTape(k as "memory"))).toEqual([
      "orange",
      "orange",
      "orange",
    ]);
    expect(
      ["quote", "photo_set", "illustration_set", "video", "audio"].map((k) => entryTape(k as "quote")),
    ).toEqual(["blue", "blue", "blue", "blue", "blue"]);
  });
});

describe("mediaSrc", () => {
  it("puts the server base before the relative url and adds the thumbnail", () => {
    expect(mediaSrc("/api/files/sm_media/m1/a.jpg")).toBe(
      "http://127.0.0.1:8090/api/files/sm_media/m1/a.jpg",
    );
    expect(mediaSrc("/api/files/sm_media/m1/a.jpg", "600x400")).toBe(
      "http://127.0.0.1:8090/api/files/sm_media/m1/a.jpg?thumb=600x400",
    );
    expect(mediaSrc("/api/files/x.jpg?token=t", "600x400")).toBe(
      "http://127.0.0.1:8090/api/files/x.jpg?token=t&thumb=600x400",
    );
  });
});

describe("embedThumb", () => {
  it("is YouTube's still for a YouTube embed and nothing for Vimeo", () => {
    expect(
      embedThumb({ provider: "youtube", src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" }),
    ).toBe("https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg");
    expect(embedThumb({ provider: "youtube", src: "https://www.youtube-nocookie.com/embed/a?b" })).toBeNull();
    expect(embedThumb({ provider: "vimeo", src: "https://player.vimeo.com/video/76979871" })).toBeNull();
  });
});

describe("formatDuration", () => {
  it("writes minutes and seconds, hours when there are", () => {
    expect(formatDuration(48)).toBe("0:48");
    expect(formatDuration(72.4)).toBe("1:12");
    expect(formatDuration(3723)).toBe("1:02:03");
  });

  it("is empty until the length is known", () => {
    expect(formatDuration(Number.NaN)).toBe("");
    expect(formatDuration(Number.POSITIVE_INFINITY)).toBe("");
  });
});

describe("wrapIndex", () => {
  it("wraps around both ends", () => {
    expect(wrapIndex(2, 2)).toBe(0);
    expect(wrapIndex(-1, 3)).toBe(2);
    expect(wrapIndex(1, 0)).toBe(0);
  });
});
