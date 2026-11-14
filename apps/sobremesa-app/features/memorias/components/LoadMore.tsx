"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { t } from "@/lib/i18n";

export type LoadMoreProps = {
  hasMore: boolean;
  loading: boolean;
  failed: boolean;
  onLoad: () => void;
};

/** End of the board: asks for the next page when it comes near the screen (infinite scroll) and offers a button for
 *  those who don't scroll; "Buscando recuerdos anteriores…" is announced while it loads. */
export function LoadMore({ hasMore, loading, failed, onLoad }: LoadMoreProps) {
  const sentinel = useRef<HTMLDivElement>(null);
  const near = useEffectEvent(() => {
    if (hasMore && !loading && !failed) onLoad();
  });

  // Observed again after each page: a new observer reports at once, so a sentinel still in view asks for the next.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore || loading || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && near(), {
      rootMargin: "600px 0px",
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loading]);

  return (
    <div ref={sentinel} className="flex flex-col items-center gap-4">
      <p role="status" className="text-center text-base/6 text-cafe italic sm:text-lg/7">
        {loading ? t("album.loading") : failed ? t("album.loadError") : ""}
      </p>
      {hasMore && !loading && (
        <button
          type="button"
          onClick={onLoad}
          className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-cafe/35 px-5 py-1 text-base text-tinta hover:text-cobalto"
        >
          {t("album.loadMore")}
        </button>
      )}
    </div>
  );
}
