import { expect, test, type Locator } from "@playwright/test";

/**
 * Focuses `el` from the keyboard and returns how many px of its focus ring (outline + offset) fall outside the
 * nearest ancestors that clip (overflow other than visible), per side. All zeros = the ring is fully painted.
 */
async function clippedRing(el: Locator) {
  await el.page().keyboard.press("Tab"); // keyboard modality, so programmatic focus matches :focus-visible
  await el.focus();
  return el.evaluate((node) => {
    const style = getComputedStyle(node);
    if (!node.matches(":focus-visible") || style.outlineStyle === "none") throw new Error("no focus ring");
    const out = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
    const r = node.getBoundingClientRect();
    const ring = { top: r.top - out, left: r.left - out, bottom: r.bottom + out, right: r.right + out };
    const clipped = { top: 0, left: 0, bottom: 0, right: 0 };
    for (let a = node.parentElement; a; a = a.parentElement) {
      const s = getComputedStyle(a);
      if (s.overflowX === "visible" && s.overflowY === "visible") continue;
      const c = a.getBoundingClientRect();
      clipped.top = Math.max(clipped.top, c.top - ring.top);
      clipped.left = Math.max(clipped.left, c.left - ring.left);
      clipped.bottom = Math.max(clipped.bottom, ring.bottom - c.bottom);
      clipped.right = Math.max(clipped.right, ring.right - c.right);
    }
    return clipped;
  });
}

const none = { top: 0, left: 0, bottom: 0, right: 0 };

for (const [width, height] of [
  [1440, 900],
  [402, 874],
]) {
  test(`a ${width} px el anillo de foco de las tarjetas no se recorta`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    expect(await clippedRing(page.locator('[data-pos="0"] a').first())).toEqual(none);
    expect(
      await clippedRing(page.locator('section[aria-labelledby="inicio-memorias"] li a').first()),
    ).toEqual(none);
  });
}
