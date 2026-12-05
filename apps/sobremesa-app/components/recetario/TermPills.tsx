"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ChevronDownIcon } from "lucide-react";
import { t } from "@/lib/i18n";
import type { Pill, TermPillsData } from "@/lib/term-pills";
import { cn } from "@/lib/utils";
import { pill } from "./pill";

function PillLink({ p, size }: { p: Pill; size: "lg" | "md" }) {
  return (
    <Link
      href={p.href}
      scroll={false}
      aria-current={p.current ? "page" : undefined}
      className={pill({ tone: p.current ? "on" : "off", size })}
    >
      {p.name}
    </Link>
  );
}

/** "Todas", the popular terms and "Otros", which opens the panel with every visible taxonomy. Each pill is a link that
 *  puts its term in the URL (the page filters on the server); the chosen one has `aria-current`. Without JavaScript
 *  "Otros" doesn't open, and the row and the recipes' tags still filter. */
export function TermPills({ pills }: { pills: TermPillsData }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <nav aria-label={t("recipes.termsNav")} className="flex flex-col gap-5">
      <ul className="flex flex-wrap justify-center gap-x-4 gap-y-3">
        {pills.row.map((p) => (
          <li key={p.ref}>
            <PillLink p={p} size="lg" />
          </li>
        ))}
        <li>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((o) => !o)}
            className={cn(pill({ tone: pills.other.current ? "on" : "off" }), "cursor-pointer pr-5")}
          >
            {pills.other.label}
            <ChevronDownIcon
              aria-hidden
              className={cn("size-4.5 motion-safe:transition-transform", open && "rotate-180")}
            />
          </button>
        </li>
      </ul>
      <div
        id={panelId}
        role="group"
        aria-label={t("recipes.allTerms")}
        hidden={!open}
        className="flex flex-col gap-5 rounded-2xl border border-recetario-pildora bg-recetario-panel px-7 pt-6 pb-7"
      >
        {pills.groups.map((g) => (
          <div key={g.key} className="flex flex-wrap items-baseline gap-x-6 gap-y-2.5">
            <h2 className="shrink-0 grow-0 basis-50 font-serif text-xl/11 font-bold text-recetario-texto">
              {g.name}
            </h2>
            <ul className="flex min-w-0 shrink grow-999 basis-80 flex-wrap gap-2.5">
              {g.terms.map((p) => (
                <li key={p.ref}>
                  <PillLink p={p} size="md" />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
