import Link from "next/link";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import type { SavedState } from "../params";

/** Nothing saved (or given a heart) yet: says how, and where to start. */
export function SavedEmpty({ state }: { state: SavedState }) {
  const filtered = state.page > 1;
  return (
    <div className="flex flex-col items-start gap-4">
      <p className="max-w-2xl text-xl text-cafe italic">
        {t(filtered ? "saved.emptyPage" : `saved.empty.${state.tab}.${state.type}`)}
      </p>
      {!filtered && (
        <Button asChild size="lg" className="text-lg">
          <Link href={state.type === "recipes" ? "/recetas" : "/memorias"}>
            {t(`saved.browse.${state.type}`)}
          </Link>
        </Button>
      )}
    </div>
  );
}
