"use client";

import { useEffect, useEffectEvent, useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDebounced } from "@/lib/use-debounced";

/** The table's search: typed freely, handed to `onSearch` (into the URL) once typing stops. Only what the person typed
 *  is handed on, never what the field took from the URL: Next keeps a page it leaves mounted but hidden (Activity), and
 *  there `value` is the other page's query, so syncing used to empty the field and, on coming back, put `q` out of the
 *  URL. A search the URL gets from elsewhere ("Limpiar filtros", going back) replaces what the field shows, unless the
 *  person is still typing something else. */
export function SearchField({
  label,
  value,
  onSearch,
}: {
  label: string;
  value: string;
  onSearch: (q: string) => void;
}) {
  const id = useId();
  const [q, setQ] = useState(value);
  /** Typed and not yet in the URL. */
  const [typing, setTyping] = useState(false);
  const [shown, setShown] = useState(value);
  if (value !== shown) {
    setShown(value);
    if (!typing || value === q.trim()) {
      setQ(value);
      setTyping(false);
    }
  }
  const debounced = useDebounced(q.trim(), 400);
  const search = useEffectEvent((text: string) => {
    if (typing && text !== value) onSearch(text);
  });
  useEffect(() => search(debounced), [debounced]);
  return (
    <div className="flex min-w-60 flex-1 flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setTyping(true);
        }}
      />
    </div>
  );
}
