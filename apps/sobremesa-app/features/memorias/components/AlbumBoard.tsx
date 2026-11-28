"use client";

import { useMemo, useState } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import type { MemoriesPage, MemoryItem, NoteKind } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { useLive } from "@/lib/live";
import { dealColumns } from "../album";
import { memoriesInfiniteQuery } from "../album-queries";
import { ListPending } from "@/components/memory/list-pending";
import { useColumns } from "../useColumns";
import { LoadMore } from "./LoadMore";
import { MemoryEntry } from "@/components/memory/MemoryEntry";
import { MemoryViewer } from "@/components/memory/MemoryViewer";
import { PasteLink } from "./PasteLink";

export type AlbumBoardProps = {
  /** The album's recipe; without it, every album (/memorias), each card saying which one it comes from. */
  recipe?: { id: string; slug: string };
  kind?: NoteKind;
  /** The first page, rendered on the server. */
  initial: MemoriesPage;
};

const flatten = (pages: MemoriesPage[] | undefined) => {
  const seen = new Set<string>();
  return (pages ?? []).flatMap((p) => p.items).filter((m) => !seen.has(m.id) && !!seen.add(m.id));
};

/** The white board of an album with its cards in columns, the next pages as one scrolls, and the viewer, which goes
 *  through the loaded memories and asks for the next page past the last one. A memory published while one looks
 *  shows up on top (useLive). */
export function AlbumBoard({ recipe, kind, initial }: AlbumBoardProps) {
  const queryClient = useQueryClient();
  const options = memoriesInfiniteQuery(recipe?.slug, kind);
  const query = useInfiniteQuery({
    ...options,
    initialData: { pages: [initial], pageParams: [""] },
    initialDataUpdatedAt: 0, // read again in the browser at once: the server can't know the visitor's ♥
  });
  const { data, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = query;
  // Until the first page is read again the cards wait for it (ListPending) and then take its liked/saved as their
  // seed, and no next page is asked for (the sentinel, the button and the viewer wait too). If the read fails, each
  // card asks for itself.
  const pending = query.dataUpdatedAt === 0 && !query.isError;
  // Never cancel a read in course (a refetch of useLive, the first page's): the next page waits for it.
  const loadNext = () => fetchNextPage({ cancelRefetch: false });
  const items = useMemo(() => flatten(data?.pages), [data]);
  const columns = dealColumns(items, useColumns());
  const [openId, setOpenId] = useState<string | null>(null);

  useLive([{ collection: "notes", ...(recipe && { filter: `recipe = "${recipe.id}"` }) }], () =>
    queryClient.invalidateQueries({ queryKey: options.queryKey }),
  );

  const at = openId ? items.findIndex((m) => m.id === openId) : -1;
  const open = (item: MemoryItem) => setOpenId(item.id);
  const onPrev = at > 0 ? () => setOpenId(items[at - 1].id) : undefined;
  const onNext =
    at >= 0 && (at < items.length - 1 || (hasNextPage && !pending))
      ? () => {
          if (at < items.length - 1) return setOpenId(items[at + 1].id);
          if (isFetchingNextPage) return;
          loadNext().then((res) => {
            const next = flatten(res.data?.pages)[at + 1];
            if (next) setOpenId(next.id);
          });
        }
      : undefined;

  return (
    <ListPending value={pending}>
      <section
        aria-label={t(recipe ? "album.board" : "album.boardAll")}
        className="-mx-5 flex flex-col gap-10 border-t border-border bg-tablero px-5 pt-10 pb-7 sm:mx-0 sm:rounded-2xl sm:border sm:px-8 sm:pt-11.5 sm:pb-8 lg:px-12"
      >
        {items.length > 0 ? (
          <div className="flex items-start gap-10">
            {columns.map((column, i) => (
              <div key={i} data-column={i} className="flex min-w-0 flex-1 flex-col gap-11">
                {column.map((item) => (
                  <MemoryEntry key={item.id} item={item} showAlbum={!recipe} onOpen={open} />
                ))}
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-6 py-10 text-center">
            <p className="max-w-160 font-receta text-xl/8 text-cafe">
              {t(kind ? "album.emptyKind" : recipe ? "album.empty" : "album.emptyAll")}
            </p>
            {recipe && <PasteLink slug={recipe.slug} />}
          </div>
        )}
        <LoadMore
          hasMore={hasNextPage && !pending}
          loading={isFetchingNextPage}
          failed={isFetchNextPageError}
          onLoad={() => void loadNext()}
        />
        <MemoryViewer
          item={at >= 0 ? items[at] : null}
          onClose={() => setOpenId(null)}
          onPrev={onPrev}
          onNext={onNext}
          showAlbum={!recipe}
        />
      </section>
    </ListPending>
  );
}
