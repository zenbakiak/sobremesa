"use client";

import { useEffect, useState } from "react";
import { heroParallaxEnabled } from "../parallax";

/** Whether the hero's photos get depth and parallax (features/inicio/parallax.ts). Only then it loads
 *  img-auto-parallax, which registers <img-auto-parallax>: a separate chunk, never in the first bundle nor on the
 *  server. False on the server, until the browser answers, and as soon as reduced motion turns on. */
export function useHeroParallax(reduced: boolean) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Also checked by heroParallaxEnabled, but here the build sees it: without the flag it drops the import below,
    // so the package, its model (~19 MB) and ONNX Runtime's wasm (~29 MB) don't even reach .next/static.
    if (process.env.NEXT_PUBLIC_HERO_PARALLAX !== "true") return;
    let live = true;
    heroParallaxEnabled({
      flag: process.env.NEXT_PUBLIC_HERO_PARALLAX,
      secure: window.isSecureContext,
      // On hydration `reduced` is still the server's false: ask the browser too, or the package would load for nothing.
      reducedMotion: reduced || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true,
      gpu: navigator.gpu,
    })
      .then(async (on) => {
        if (on) await import("img-auto-parallax/define");
        if (live) setReady(on);
      })
      // The photos stay as they are; only the effect is lost.
      .catch((error: unknown) => console.warn("[hero] could not load img-auto-parallax:", error));
    return () => {
      live = false;
    };
  }, [reduced]);

  return ready && !reduced;
}
