"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { label, t } from "@/lib/i18n";
import { PB_URL } from "@/lib/pb";
import type { AdminRecipe } from "../queries";
import { selectColumn, SortHeader } from "./DataTable";

const TERMS_SHOWN = 3;
export const recipeName = (r: AdminRecipe) => r.title || t("admin.untitled");
const number = (n: number) => n.toLocaleString("es-MX");
export const shortDate = (iso: string) =>
  new Date(iso.replace(" ", "T")).toLocaleDateString("es-MX", { dateStyle: "medium" });

/** The recipes table's columns (PRD-25); the title opens the drawer. */
export function recipeColumns(sort: string, onSort: (s: string) => void, open: (id: string) => void) {
  const sortable = (key: string, text: string) =>
    function Header() {
      return <SortHeader label={text} sortKey={key} sort={sort} onSort={onSort} />;
    };
  const stat = (key: "views" | "likes" | "saves" | "memories" | "impressions", sortKey?: string) => ({
    id: key,
    header: sortKey ? sortable(sortKey, t(`admin.col.${key}`)) : t(`admin.col.${key}`),
    cell: ({ row }: { row: { original: AdminRecipe } }) => number(row.original[key]),
  });
  const columns: ColumnDef<AdminRecipe>[] = [
    selectColumn(recipeName),
    {
      id: "title",
      header: sortable("title", t("admin.col.title")),
      cell: ({ row: { original: r } }) => (
        <button
          type="button"
          className="flex max-w-72 items-center gap-3 text-left font-medium underline-offset-4 hover:underline"
          aria-label={t("admin.open", { name: recipeName(r) })}
          onClick={() => open(r.id)}
        >
          {r.cover ? (
            // eslint-disable-next-line @next/next/no-img-element -- a 40px thumbnail from PocketBase
            <img
              src={`${PB_URL}/api/files/recipes/${r.id}/${r.cover}?thumb=100x100`}
              alt=""
              className="size-10 shrink-0 rounded-md object-cover"
            />
          ) : (
            <span aria-hidden className="size-10 shrink-0 rounded-md bg-muted" />
          )}
          <span className="truncate">{recipeName(r)}</span>
        </button>
      ),
    },
    {
      id: "author",
      header: t("admin.col.author"),
      cell: ({ row }) => row.original.author?.name ?? t("admin.noAuthor"),
    },
    {
      id: "status",
      header: t("admin.col.status"),
      cell: ({ row }) => <Badge variant="secondary">{t(`recipeStatus.${row.original.status}`)}</Badge>,
    },
    {
      id: "terms",
      header: t("admin.col.terms"),
      cell: ({ row: { original: r } }) => (
        <span className="flex max-w-64 flex-wrap gap-1">
          {r.terms.slice(0, TERMS_SHOWN).map((x) => (
            <Badge key={x.id} variant="outline">
              {label(x.name)}
            </Badge>
          ))}
          {r.terms.length > TERMS_SHOWN && <Badge variant="outline">+{r.terms.length - TERMS_SHOWN}</Badge>}
        </span>
      ),
    },
    stat("views", "views"),
    stat("likes", "likes"),
    stat("saves"),
    stat("memories"),
    stat("impressions"),
    {
      id: "updated",
      header: sortable("updated", t("admin.col.updated")),
      cell: ({ row }) => shortDate(row.original.updated),
    },
  ];
  return columns;
}
