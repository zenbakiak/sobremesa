"use client";

import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t } from "@/lib/i18n";
import { useDebounced } from "@/lib/use-debounced";
import { adminUsersQuery } from "../queries";

export type PickedAuthor = { id: string; name: string };

/** Picks a person by searching the admin's list of people (active accounts only: the server refuses the rest as
 *  authors). The chosen one shows as a chip that clears the choice. */
export function AuthorPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: PickedAuthor | null;
  onChange: (author: PickedAuthor | null) => void;
}) {
  const id = useId();
  const [q, setQ] = useState("");
  const debounced = useDebounced(q.trim(), 300);
  const found = useQuery({ ...adminUsersQuery({ q: debounced, status: "active" }, 8), enabled: !!debounced });

  if (value)
    return (
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{label}</span>
        <span className="inline-flex items-center gap-1 self-start rounded-full bg-muted py-1 pr-1 pl-3">
          {value.name}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("admin.filter.clear")}
            onClick={() => onChange(null)}
          >
            <XIcon aria-hidden />
          </Button>
        </span>
      </div>
    );
  return (
    <div className="relative flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="search"
        value={q}
        placeholder={t("admin.filter.authorSearch")}
        onChange={(e) => setQ(e.target.value)}
      />
      {debounced && found.data && (
        <ul className="flex flex-col rounded-md border border-border bg-popover">
          {found.data.items.length === 0 && <li className="px-3 py-2">{t("admin.filter.noAuthors")}</li>}
          {found.data.items.map((u) => (
            <li key={u.id}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                onClick={() => {
                  setQ("");
                  onChange({ id: u.id, name: u.name || u.email });
                }}
              >
                {u.name || u.email} <span className="text-muted-foreground">· {u.email}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
