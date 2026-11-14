"use client";

import {
  BookOpenIcon,
  FeatherIcon,
  ImageIcon,
  type LucideIcon,
  MicIcon,
  PencilIcon,
  QuoteIcon,
  VideoIcon,
} from "lucide-react";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { PASTE_KINDS, type PasteKind } from "../schema";

const ICONS: Record<PasteKind, LucideIcon> = {
  memory: BookOpenIcon,
  poem: FeatherIcon,
  quote: QuoteIcon,
  photo_set: ImageIcon,
  illustration_set: PencilIcon,
  video: VideoIcon,
  audio: MicIcon,
};

/** "¿Qué quieres pegar?": one toggle button per kind (aria-pressed), stacked beside the form on wide screens and a
 *  row that scrolls sideways above it on phones. */
export function KindPicker({ value, onChange }: { value: PasteKind; onChange: (kind: PasteKind) => void }) {
  return (
    <section aria-labelledby="pegar-tipos" className="flex min-w-0 flex-col gap-4 lg:w-80 lg:shrink-0">
      <h2 id="pegar-tipos" className="font-titulo text-xl font-medium italic">
        {t("pegarRecuerdo.kinds")}
      </h2>
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-2 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0">
        {PASTE_KINDS.map((kind) => {
          const Icon = ICONS[kind];
          const on = kind === value;
          return (
            <button
              key={kind}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(kind)}
              className={cn(
                "flex min-h-15 shrink-0 items-center gap-3.5 rounded-md border px-4 py-2 text-left",
                on
                  ? "border-secondary bg-secondary text-secondary-foreground"
                  : "border-input hover:bg-accent",
              )}
            >
              <Icon aria-hidden className="size-6 shrink-0" />
              <span className="flex flex-col">
                <span className="text-lg font-medium">{t(`pegarRecuerdo.kind.${kind}`)}</span>
                <span className="hidden text-sm italic sm:block">{t(`pegarRecuerdo.hint.${kind}`)}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
