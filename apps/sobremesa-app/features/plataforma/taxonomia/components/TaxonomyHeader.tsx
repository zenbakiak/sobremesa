"use client";

import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import type { Taxonomy } from "@sobremesa/shared";
import { AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { label, t, tn } from "@/lib/i18n";
import type { VisibilityChange } from "../queries";

/** Where a visible taxonomy sits among the visible ones; a hidden one has none and can't be moved. */
export type Place = { first: boolean; last: boolean };

/** The always-shown head of a taxonomy's accordion item: the trigger (its name and a summary: how many values, and
 *  whether it is hidden; named by the first and described by the second), and beside it, not inside (no control
 *  within a button), its box ("Visible" = not `hidden`) and, when visible, Subir/Bajar among the visible ones. */
export function TaxonomyHeader({
  taxonomy,
  nameId,
  count,
  place,
  sorting,
  onChange,
  onSort,
}: {
  taxonomy: Taxonomy;
  nameId: string;
  count: number;
  place?: Place;
  sorting: boolean;
  onChange: (change: VisibilityChange) => void;
  onSort: (step: -1 | 1) => void;
}) {
  const name = label(taxonomy.name);
  const boxId = `${nameId}-visible`;
  const summaryId = `${nameId}-summary`;
  const summary = [tn("taxonomyAdmin.termCount", count), taxonomy.hidden && t("taxonomyAdmin.hiddenTag")]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <div className="min-w-0 flex-1 basis-40">
        <AccordionTrigger
          level={2}
          aria-labelledby={nameId}
          aria-describedby={summaryId}
          className="items-center py-4 hover:no-underline"
        >
          <span className="flex min-w-0 flex-col gap-1">
            <span id={nameId} className="font-titulo text-2xl font-bold break-words text-cafe">
              {name}
            </span>
            <span id={summaryId} className="text-base font-normal text-muted-foreground">
              {summary}
            </span>
          </span>
        </AccordionTrigger>
      </div>
      <div className="flex items-center gap-3 pb-3 sm:pb-0">
        <Checkbox
          id={boxId}
          checked={!taxonomy.hidden}
          aria-label={t("taxonomyAdmin.taxonomyVisible", { name })}
          onCheckedChange={(on) =>
            onChange({ collection: "taxonomies", id: taxonomy.id, patch: { hidden: on !== true } })
          }
          className="size-5 bg-background"
        />
        <Label htmlFor={boxId} className="font-cuenta text-base">
          {t("taxonomyAdmin.visible")}
        </Label>
        {place && (
          <>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              disabled={place.first || sorting}
              onClick={() => onSort(-1)}
              aria-label={t("taxonomyAdmin.moveUp", { name })}
            >
              <ArrowUpIcon aria-hidden />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              disabled={place.last || sorting}
              onClick={() => onSort(1)}
              aria-label={t("taxonomyAdmin.moveDown", { name })}
            >
              <ArrowDownIcon aria-hidden />
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
