"use client";

import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  type RowSelectionState,
  useReactTable,
} from "@tanstack/react-table";
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { t } from "@/lib/i18n";
import { nextSort } from "../params";

/** A server-paginated admin table (PRD-25): what the server gave for the page, with a checkbox per row and one for the
 *  whole page. Sorting and paging live in the URL; the parent owns the selection. On a phone it scrolls sideways. */
export function DataTable<T extends { id: string }>({
  columns,
  data,
  selection,
  onSelectionChange,
  label,
}: {
  columns: ColumnDef<T>[];
  data: T[];
  selection: RowSelectionState;
  onSelectionChange: (s: RowSelectionState) => void;
  label: string;
}) {
  // The table is rebuilt from props each render (data, selection), so the compiler's memoization does not apply.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns,
    getRowId: (r) => r.id,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
    state: { rowSelection: selection },
    onRowSelectionChange: (u) => onSelectionChange(typeof u === "function" ? u(selection) : u),
  });
  return (
    <div className="w-full overflow-x-auto rounded-lg border border-border">
      <Table aria-label={label} className="min-w-max">
        <TableHeader>
          {table.getHeaderGroups().map((g) => (
            <TableRow key={g.id}>
              {g.headers.map((h) => (
                <TableHead key={h.id}>{flexRender(h.column.columnDef.header, h.getContext())}</TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id} data-state={row.getIsSelected() ? "selected" : undefined}>
              {row.getVisibleCells().map((cell) => (
                <TableCell key={cell.id}>
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** The checkbox column: "select the whole page" in the header and one per row, named after the row. */
export function selectColumn<T>(name: (row: T) => string): ColumnDef<T> {
  return {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        aria-label={t("admin.selectPage")}
        checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")}
        onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)}
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        aria-label={t("admin.selectRow", { name: name(row.original) })}
        checked={row.getIsSelected()}
        onCheckedChange={(v) => row.toggleSelected(!!v)}
      />
    ),
  };
}

/** A header that sorts by the server key `sortKey`: ascending, descending, then the default. */
export function SortHeader({
  label,
  sortKey,
  sort,
  onSort,
}: {
  label: string;
  sortKey: string;
  sort: string;
  onSort: (sort: string) => void;
}) {
  const Icon = sort === sortKey ? ArrowUpIcon : sort === `-${sortKey}` ? ArrowDownIcon : ArrowUpDownIcon;
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="-ml-2"
      aria-label={t("admin.sortBy", { column: label })}
      data-sort={sort.replace(/^-/, "") === sortKey ? sort : undefined}
      onClick={() => onSort(nextSort(sort, sortKey))}
    >
      {label}
      <Icon aria-hidden className="size-4" />
    </Button>
  );
}
