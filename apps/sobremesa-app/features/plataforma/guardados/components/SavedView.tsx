"use client";

import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MemoryEntry } from "@/components/memory/MemoryEntry";
import { RecipeGrid } from "@/components/RecipeGrid";
import { t } from "@/lib/i18n";
import { useLive } from "@/lib/live";
import { useSession } from "@/lib/session";
import type { SavedState } from "../params";
import { savedPageQuery } from "../queries";
import { SavedEmpty } from "./SavedEmpty";
import { SavedPagination } from "./SavedPagination";
import { SavedTabs } from "./SavedTabs";

/** /plataforma/guardados: what the person saved or gave a heart, recipes or memories, 25 a page; kept fresh when
 *  something is unpublished or saved elsewhere. A memory card opens its own page. Rendered inside RequireSession. */
export function SavedView({ state }: { state: SavedState }) {
  const session = useSession();
  const user = session?.id ?? "";
  const router = useRouter();
  const queryClient = useQueryClient();
  const page = useQuery({ ...savedPageQuery(user, state), enabled: !!user });
  useLive([{ collection: "recipes" }, { collection: "notes" }, { collection: "bookmarks" }], () =>
    queryClient.invalidateQueries({ queryKey: ["saved"] }),
  );

  const data = page.data;
  return (
    <div className="flex flex-col gap-8">
      <SavedTabs state={state} />
      {page.isError && (
        <p role="alert" className="text-lg">
          {t("saved.loadError")}
        </p>
      )}
      {page.isPending && !page.isError && (
        <p role="status" className="text-lg">
          {t("saved.loading")}
        </p>
      )}
      {data && data.items.length === 0 && <SavedEmpty state={state} />}
      {data?.type === "recipes" && data.items.length > 0 && <RecipeGrid recipes={data.items} />}
      {data?.type === "notes" && data.items.length > 0 && (
        <ul className="grid items-start gap-8 md:grid-cols-2 lg:grid-cols-3">
          {data.items.map((item) => (
            <li key={item.id}>
              <MemoryEntry
                item={item}
                showAlbum
                onOpen={(memory) => router.push(`/memorias/${encodeURIComponent(memory.slug)}`)}
              />
            </li>
          ))}
        </ul>
      )}
      {data && <SavedPagination state={state} totalPages={data.totalPages} />}
    </div>
  );
}
