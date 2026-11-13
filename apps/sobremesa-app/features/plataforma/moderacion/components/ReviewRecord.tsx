"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { ClientResponseError } from "pocketbase";
import { t } from "@/lib/i18n";

/** Loading, "not found" (or not yours to see: the server answers 404 to both) and load errors of a review page;
 *  `children` once the record is there. */
export function ReviewRecord<T>({
  query,
  children,
}: {
  query: UseQueryResult<T>;
  children: (data: T) => React.ReactNode;
}) {
  if (query.data !== undefined) return children(query.data);
  return (
    <div className="mx-auto w-full max-w-contenido px-5 pt-12 pb-20 md:px-15">
      {query.isError ? (
        <p role="alert" className="text-lg">
          {t(
            query.error instanceof ClientResponseError && query.error.status === 404
              ? "moderation.notFound"
              : "moderation.loadError",
          )}
        </p>
      ) : (
        <p role="status" className="text-lg">
          {t("moderation.loading")}
        </p>
      )}
    </div>
  );
}
