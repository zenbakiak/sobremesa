"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PlusIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t } from "@/lib/i18n";
import { useDebounced } from "@/lib/use-debounced";
import type { ContentKind } from "../kinds";
import { listHref, type ListState, STATUSES } from "../params";

/** "Agregar receta" (memories have no such button: they are pasted from a recipe's album), the title search (into the URL once typing stops) and the status filter (links, so each
 *  status has its URL). Both start again at page 1. */
export function MyListToolbar({ kind, state }: { kind: ContentKind; state: ListState }) {
  const router = useRouter();
  const [q, setQ] = useState(state.q);
  const debounced = useDebounced(q.trim(), 400);
  useEffect(() => {
    if (debounced !== state.q)
      router.replace(listHref(kind.base, { ...state, q: debounced, page: 1 }), { scroll: false });
  }, [debounced, state, router, kind.base]);

  const searchId = `mis-${kind.collection}-q`;
  const filters: { status: ListState["status"]; label: string }[] = [
    { status: "", label: "myRecipes.all" },
    ...STATUSES.map((status) => ({ status, label: `recipeStatus.${status}` })),
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-1 basis-64 flex-col gap-2">
          <Label htmlFor={searchId} className="text-lg font-normal">
            {t("myRecipes.search")}
          </Label>
          <Input
            id={searchId}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t(`${kind.messages}.searchPlaceholder`)}
            className="h-12 max-w-xl bg-background text-lg md:text-lg"
          />
        </div>
        {kind.newHref && (
          <Button asChild size="lg" className="h-12 text-lg">
            <Link href={kind.newHref}>
              <PlusIcon aria-hidden />
              {t(`${kind.messages}.add`)}
            </Link>
          </Button>
        )}
      </div>
      <nav aria-label={t("myRecipes.status")}>
        <ul className="flex flex-wrap gap-2">
          {filters.map(({ status, label }) => {
            const active = status === state.status;
            return (
              <li key={label}>
                <Link
                  href={listHref(kind.base, { q: state.q, status })}
                  aria-current={active ? "page" : undefined}
                  className={buttonVariants({
                    variant: active ? "default" : "outline",
                    className: "text-base",
                  })}
                >
                  {t(label)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
