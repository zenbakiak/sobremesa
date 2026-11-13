"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t } from "@/lib/i18n";
import { useDebounced } from "@/lib/use-debounced";
import { listHref, type ListState } from "../../params";

/** Search by title or author, into the URL once typing stops; it starts again at page 1. */
export function QueueSearch({ base, state }: { base: string; state: Pick<ListState, "q" | "page"> }) {
  const router = useRouter();
  const [q, setQ] = useState(state.q);
  const debounced = useDebounced(q.trim(), 400);
  useEffect(() => {
    if (debounced !== state.q) router.replace(listHref(base, { q: debounced }), { scroll: false });
  }, [debounced, state.q, base, router]);

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="moderacion-q" className="text-lg font-normal">
        {t("moderation.search")}
      </Label>
      <Input
        id="moderacion-q"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t("moderation.searchPlaceholder")}
        className="h-12 max-w-xl bg-background text-lg md:text-lg"
      />
    </div>
  );
}
