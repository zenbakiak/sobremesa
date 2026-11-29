"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { useLive } from "@/lib/live";
import { useSession } from "@/lib/session";
import { type ContentKind, RECIPES } from "../kinds";
import type { ListState } from "../params";
import { myListQuery } from "../queries";
import { MyListPagination } from "./MyListPagination";
import { MyListRow } from "./MyListRow";
import { MyListToolbar } from "./MyListToolbar";

/** /plataforma/recetas and /plataforma/memorias: the person's records in every status, searchable and filterable
 *  through the URL, kept fresh as they change (here, in apps/web or by an editor). Rendered inside RequireSession. */
export function MyListView({ kind, state }: { kind: ContentKind; state: ListState }) {
  const session = useSession();
  const authorId = session?.id ?? "";
  const queryClient = useQueryClient();
  const items = useQuery({ ...myListQuery(kind, authorId, state), enabled: !!authorId });
  useLive([{ collection: kind.collection }], () =>
    queryClient.invalidateQueries({ queryKey: [kind.collection, "mine"] }),
  );

  const filtered = Boolean(state.q || state.status || state.page > 1);
  const data = items.data;
  return (
    <div className="flex flex-col gap-8">
      <MyListToolbar kind={kind} state={state} />
      {items.isError && (
        <p role="alert" className="text-lg">
          {t(`${kind.messages}.loadError`)}
        </p>
      )}
      {items.isPending && !items.isError && (
        <p role="status" className="text-lg">
          {t(`${kind.messages}.loading`)}
        </p>
      )}
      {data &&
        (data.items.length ? (
          <ul className="flex flex-col">
            {data.items.map((item) => (
              <MyListRow key={item.id} kind={kind} item={item} />
            ))}
          </ul>
        ) : filtered ? (
          <p className="text-xl text-cafe italic">{t(`${kind.messages}.emptyFiltered`)}</p>
        ) : (
          <div className="flex flex-col items-start gap-4">
            <p className="text-xl text-cafe italic">{t(`${kind.messages}.empty`)}</p>
            {/* A memory starts in a recipe's album: the empty list points to the recipes. */}
            <Button asChild size="lg" className="text-lg">
              <Link href={kind.newHref ?? RECIPES.site}>
                {t(kind.newHref ? `${kind.messages}.add` : "myMemories.browse")}
              </Link>
            </Button>
          </div>
        ))}
      {data && <MyListPagination kind={kind} state={state} totalPages={data.totalPages} />}
    </div>
  );
}
