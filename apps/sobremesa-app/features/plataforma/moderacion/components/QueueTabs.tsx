"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { QUEUE_BASE, REVIEW_KINDS, type ReviewKind } from "../params";
import { queueCountQuery } from "../queries";

function Tab({ kind, active }: { kind: ReviewKind; active: boolean }) {
  const count = useQuery(queueCountQuery(kind)).data;
  return (
    <Link
      href={QUEUE_BASE[kind]}
      aria-current={active ? "page" : undefined}
      className={buttonVariants({ variant: active ? "default" : "outline", className: "text-base" })}
    >
      {t(`moderation.tab.${kind}`)}
      {count !== undefined && (
        <Badge variant={active ? "secondary" : "outline"} className="text-sm">
          {count}
        </Badge>
      )}
    </Link>
  );
}

/** Recetas | Memorias, each with how many wait in review. Links, so each tab has its URL. */
export function QueueTabs({ active }: { active: ReviewKind }) {
  return (
    <nav aria-label={t("moderation.tabs")}>
      <ul className="flex flex-wrap gap-2">
        {REVIEW_KINDS.map((kind) => (
          <li key={kind}>
            <Tab kind={kind} active={kind === active} />
          </li>
        ))}
      </ul>
    </nav>
  );
}
