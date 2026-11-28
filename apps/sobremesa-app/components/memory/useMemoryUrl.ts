"use client";

import { useEffect, useRef } from "react";

/** The address of a memory's own page. */
export const memoryHref = (slug: string) => `/memorias/${encodeURIComponent(slug)}`;

/** While `slug` is set the address is /memorias/<slug>, without loading the page (Next keeps the native History
 *  API in sync with its router): the first one pushes an entry, the next ones (moving between memories) replace
 *  it. The returned `close` takes that entry back (as Back would) and calls `onClose`; the browser's own Back
 *  while open just calls `onClose`. If the page goes away while open (a link in the viewer) nothing is undone. */
export function useMemoryUrl(slug: string | null, onClose: () => void) {
  const pushed = useRef(false);
  const latestClose = useRef(onClose);
  useEffect(() => {
    latestClose.current = onClose;
  });

  useEffect(() => {
    if (!slug) return;
    const href = memoryHref(slug);
    if (window.location.pathname === href) return;
    if (pushed.current) window.history.replaceState(null, "", href);
    else window.history.pushState(null, "", href);
    pushed.current = true;
  }, [slug]);

  useEffect(() => {
    const onPop = () => {
      if (!pushed.current) return;
      pushed.current = false;
      latestClose.current();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  return () => {
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
    }
    onClose();
  };
}
