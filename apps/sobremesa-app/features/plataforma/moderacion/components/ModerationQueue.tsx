"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { t } from "@/lib/i18n";
import { useLive } from "@/lib/live";
import type { ListState } from "../../params";
import { QUEUE_BASE, type ReviewKind } from "../params";
import { queueQuery } from "../queries";
import { QueuePagination } from "./QueuePagination";
import { QueueRow } from "./QueueRow";
import { QueueSearch } from "./QueueSearch";
import { QueueTabs } from "./QueueTabs";

/** /plataforma/moderacion: what waits in review, one tab per collection, the longest waiting first. It refreshes
 *  itself when someone sends or moderates (both collections: the other tab's counter changes too). */
export function ModerationQueue({ kind, state }: { kind: ReviewKind; state: Pick<ListState, "q" | "page"> }) {
  const queryClient = useQueryClient();
  const queue = useQuery(queueQuery(kind, state));
  useLive([{ collection: "recipes" }, { collection: "notes" }], () =>
    queryClient.invalidateQueries({ queryKey: ["moderation"] }),
  );

  const base = QUEUE_BASE[kind];
  const data = queue.data;
  return (
    <div className="flex flex-col gap-8">
      <QueueTabs active={kind} />
      <QueueSearch key={kind} base={base} state={state} />
      {queue.isError && (
        <p role="alert" className="text-lg">
          {t("moderation.loadError")}
        </p>
      )}
      {queue.isPending && !queue.isError && (
        <p role="status" className="text-lg">
          {t("moderation.loading")}
        </p>
      )}
      {data &&
        (data.items.length ? (
          <ul className="flex flex-col">
            {data.items.map((item) => (
              <QueueRow key={item.id} kind={kind} item={item} />
            ))}
          </ul>
        ) : (
          <p className="text-xl text-cafe italic">
            {t(state.q || state.page > 1 ? "moderation.emptyFiltered" : `moderation.empty.${kind}`)}
          </p>
        ))}
      {data && <QueuePagination base={base} state={state} totalPages={data.totalPages} />}
    </div>
  );
}
