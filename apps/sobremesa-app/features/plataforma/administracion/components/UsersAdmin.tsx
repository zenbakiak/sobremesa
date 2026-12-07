"use client";

import { useCallback, useLayoutEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import type { RowSelectionState } from "@tanstack/react-table";
import { t, tn } from "@/lib/i18n";
import {
  parseUserParams,
  ROLES,
  USER_STATUS_PARAM,
  type UserListState,
  type UserStatus,
  usersHref,
} from "../params";
import { adminUsersQuery, type BatchResult } from "../queries";
import { BatchSummary } from "./BatchSummary";
import { DataTable } from "./DataTable";
import { ListBody } from "./ListBody";
import { SearchField } from "./SearchField";
import { SelectField } from "./SelectField";
import { TablePagination } from "./TablePagination";
import { UserBatchBar } from "./UserBatchBar";
import { UserDrawer } from "./UserDrawer";
import { useSelection } from "./use-selection";
import { userColumns, userName } from "./user-columns";

/** /plataforma/administracion/usuarios (PRD-25): every person, filtered and paged by the server from the URL, with
 *  batches over the selection and a drawer per person. Rendered inside <RequireRole allow="admin">. The URL is read
 *  here, not from the page's `searchParams` (see RecipesAdmin). */
export function UsersAdmin() {
  const router = useRouter();
  const search = useSearchParams();
  const state = useMemo(() => parseUserParams(Object.fromEntries(search)), [search]);
  const list = useQuery(adminUsersQuery(state));
  const [selection, setSelection] = useSelection(usersHref(state));
  const [openId, setOpenId] = useState<string | null>(null);
  // Leaving the page only hides it (Activity): coming back, the drawer would still be open.
  useLayoutEffect(() => () => setOpenId(null), []);
  const [summary, setSummary] = useState<BatchResult | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});

  const go = useCallback(
    (patch: Partial<UserListState>) =>
      router.replace(usersHref({ ...state, page: 1, ...patch }), { scroll: false }),
    [router, state],
  );
  const items = useMemo(() => list.data?.items ?? [], [list.data]);
  const columns = useMemo(() => userColumns(state.sort, (sort) => go({ sort }), setOpenId), [state.sort, go]);
  const ids = Object.keys(selection).filter((id) => selection[id]);

  return (
    <>
      <section aria-label={t("admin.filters")} className="flex flex-wrap items-end gap-4">
        <SearchField label={t("admin.users.search")} value={state.q} onSearch={(q) => go({ q })} />
        <SelectField
          label={t("admin.filter.role")}
          value={state.role}
          empty={t("admin.filter.all")}
          options={ROLES.map((r) => ({ value: r, label: t(`config.role.${r}`) }))}
          onChange={(v) => go({ role: v as UserListState["role"] })}
        />
        <SelectField
          label={t("admin.filter.status")}
          value={state.status}
          empty={t("admin.filter.all")}
          options={(Object.keys(USER_STATUS_PARAM) as UserStatus[]).map((s) => ({
            value: s,
            label: t(`admin.userStatus.${s}`),
          }))}
          onChange={(v) => go({ status: v as UserListState["status"] })}
        />
      </section>
      {summary && (
        <BatchSummary result={summary} nameOf={(id) => names[id] ?? id} onClose={() => setSummary(null)} />
      )}
      {ids.length > 0 && (
        <UserBatchBar
          ids={ids}
          onClear={() => setSelection({})}
          onDone={(result) => {
            setNames(Object.fromEntries(items.map((u) => [u.id, userName(u)])));
            setSummary(result);
            setSelection(Object.fromEntries(result.failed.map((f) => [f.id, true])) as RowSelectionState);
          }}
        />
      )}
      <ListBody list={list}>
        <p className="text-muted-foreground">{tn("admin.total", list.data?.totalItems ?? 0)}</p>
        <DataTable
          label={t("admin.users.title")}
          columns={columns}
          data={items}
          selection={selection}
          onSelectionChange={setSelection}
        />
        <TablePagination
          page={state.page}
          totalPages={list.data?.totalPages ?? 0}
          hrefFor={(page) => usersHref({ ...state, page })}
        />
      </ListBody>
      <UserDrawer user={items.find((u) => u.id === openId) ?? null} onClose={() => setOpenId(null)} />
    </>
  );
}
