"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { t } from "@/lib/i18n";
import { PB_URL } from "@/lib/pb";
import type { AdminUser } from "../queries";
import { selectColumn, SortHeader } from "./DataTable";
import { shortDate } from "./recipe-columns";

export const userName = (u: AdminUser) => u.name || u.email;
export const userStatus = (u: AdminUser) => (u.deleted ? "deleted" : u.suspended ? "suspended" : "active");

/** The people table's columns (PRD-25); the name opens the drawer. */
export function userColumns(sort: string, onSort: (s: string) => void, open: (id: string) => void) {
  const sortable = (key: string) =>
    function Header() {
      return <SortHeader label={t(`admin.col.${key}`)} sortKey={key} sort={sort} onSort={onSort} />;
    };
  const columns: ColumnDef<AdminUser>[] = [
    selectColumn(userName),
    {
      id: "name",
      header: sortable("name"),
      cell: ({ row: { original: u } }) => (
        <button
          type="button"
          className="flex items-center gap-3 text-left font-medium underline-offset-4 hover:underline"
          aria-label={t("admin.open", { name: userName(u) })}
          onClick={() => open(u.id)}
        >
          <Avatar className="size-8">
            {u.avatar && (
              <AvatarImage
                src={`${PB_URL}/api/files/_pb_users_auth_/${u.id}/${u.avatar}?thumb=100x100`}
                alt=""
              />
            )}
            <AvatarFallback>{userName(u).slice(0, 1).toUpperCase()}</AvatarFallback>
          </Avatar>
          {u.name || t("admin.untitled")}
        </button>
      ),
    },
    { id: "email", header: sortable("email"), cell: ({ row }) => row.original.email },
    { id: "role", header: t("admin.col.role"), cell: ({ row }) => t(`config.role.${row.original.role}`) },
    {
      id: "state",
      header: t("admin.col.state"),
      cell: ({ row }) => {
        const s = userStatus(row.original);
        return (
          <Badge variant={s === "active" ? "secondary" : "destructive"}>{t(`admin.userStatus.${s}`)}</Badge>
        );
      },
    },
    {
      id: "verified",
      header: t("admin.col.verified"),
      cell: ({ row }) => t(row.original.verified ? "admin.yes" : "admin.no"),
    },
    { id: "created", header: sortable("created"), cell: ({ row }) => shortDate(row.original.created) },
    { id: "recipes", header: t("admin.col.recipes"), cell: ({ row }) => row.original.recipes },
    { id: "memories", header: t("admin.col.memories"), cell: ({ row }) => row.original.memories },
  ];
  return columns;
}
