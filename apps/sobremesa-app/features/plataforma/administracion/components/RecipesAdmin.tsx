"use client";

import { useCallback, useLayoutEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { RowSelectionState } from "@tanstack/react-table";
import { t, tn } from "@/lib/i18n";
import { useLive } from "@/lib/live";
import { parseRecipeParams, type RecipeListState, recipesHref } from "../params";
import { ADMIN_KEY, adminRecipesQuery, type BatchResult } from "../queries";
import { BatchSummary } from "./BatchSummary";
import { DataTable } from "./DataTable";
import { ListBody } from "./ListBody";
import { RecipeBatchBar } from "./RecipeBatchBar";
import { RecipeDrawer } from "./RecipeDrawer";
import { RecipeFilters } from "./RecipeFilters";
import { recipeColumns, recipeName } from "./recipe-columns";
import { TablePagination } from "./TablePagination";
import { useSelection } from "./use-selection";

/** /plataforma/administracion/recetas (PRD-25): every recipe of every person, filtered and paged by the server from
 *  the URL, with batches over the selection and a drawer to edit one. Rendered inside <RequireRole allow="admin">.
 *  The URL is read here (useSearchParams), not from the page's `searchParams`: the router keeps a prefetched page for
 *  every query of it (see components/SearchSync.tsx), so arriving by a link left the server's copy at the first query
 *  and the search changed only the address. */
export function RecipesAdmin() {
  const router = useRouter();
  const search = useSearchParams();
  const state = useMemo(() => parseRecipeParams(Object.fromEntries(search)), [search]);
  const queryClient = useQueryClient();
  const list = useQuery(adminRecipesQuery(state));
  const [selection, setSelection] = useSelection(recipesHref(state));
  const [openId, setOpenId] = useState<string | null>(null);
  // The drawer saves only with «Guardar»: closing it with changes asks first (the table is inert behind it, so no
  // other recipe can be opened meanwhile).
  const [dirty, setDirty] = useState(false);
  // Leaving the page only hides it (Activity): coming back, the drawer would still be open.
  useLayoutEffect(
    () => () => {
      setOpenId(null);
      setDirty(false);
    },
    [],
  );
  const [summary, setSummary] = useState<BatchResult | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  useLive([{ collection: "recipes" }], () =>
    queryClient.invalidateQueries({ queryKey: [...ADMIN_KEY, "recipes"] }),
  );

  const go = useCallback(
    (patch: Partial<RecipeListState>) =>
      router.replace(recipesHref({ ...state, page: 1, ...patch }), { scroll: false }),
    [router, state],
  );
  const items = useMemo(() => list.data?.items ?? [], [list.data]);
  const columns = useMemo(
    () => recipeColumns(state.sort, (sort) => go({ sort }), setOpenId),
    [state.sort, go],
  );
  const ids = Object.keys(selection).filter((id) => selection[id]);
  const authorName = items.find((r) => r.author?.id === state.author)?.author?.name ?? "";

  return (
    <>
      <RecipeFilters state={state} authorName={authorName} onChange={go} />
      {summary && (
        <BatchSummary result={summary} nameOf={(id) => names[id] ?? id} onClose={() => setSummary(null)} />
      )}
      {ids.length > 0 && (
        <RecipeBatchBar
          ids={ids}
          onClear={() => setSelection({})}
          onDone={(result) => {
            setNames(Object.fromEntries(items.map((r) => [r.id, recipeName(r)])));
            setSummary(result);
            setSelection(Object.fromEntries(result.failed.map((f) => [f.id, true])) as RowSelectionState);
          }}
        />
      )}
      <ListBody list={list}>
        <p className="text-muted-foreground">{tn("admin.total", list.data?.totalItems ?? 0)}</p>
        <DataTable
          label={t("admin.recipes.title")}
          columns={columns}
          data={items}
          selection={selection}
          onSelectionChange={setSelection}
        />
        <TablePagination
          page={state.page}
          totalPages={list.data?.totalPages ?? 0}
          hrefFor={(page) => recipesHref({ ...state, page })}
        />
      </ListBody>
      <RecipeDrawer
        recipe={items.find((r) => r.id === openId) ?? null}
        onClose={() => {
          setDirty(false);
          setOpenId(null);
        }}
        dirty={dirty}
        onDirtyChange={setDirty}
      />
    </>
  );
}
