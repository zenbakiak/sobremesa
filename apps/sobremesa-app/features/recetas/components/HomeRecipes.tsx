"use client";

import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { t } from "@/lib/i18n";
import { homeRecipesQuery } from "../home-query";
import { RecipeCarousel } from "./RecipeCarousel";

/** The home's recipe coverflow, loaded in the browser (home-query.ts): a placeholder as tall as the carousel while
 *  it loads, so the page doesn't jump, then the cards, or the empty state. */
export function HomeRecipes({ label }: { label: string }) {
  const { data } = useQuery(homeRecipesQuery());
  if (!data) {
    return (
      <div role="status" aria-label={t("home.recipesLoading")} className="relative w-full">
        <div className="coverflow-stage">
          <div className="coverflow-slide" data-pos={0}>
            <Skeleton className="size-full rounded-[inherit]" />
          </div>
        </div>
        <div className="mt-6 flex justify-center gap-4 lg:hidden">
          <Skeleton className="size-12 rounded-full" />
          <Skeleton className="size-12 rounded-full" />
        </div>
      </div>
    );
  }
  if (data.length === 0) return <p className="text-lg text-cafe italic">{t("home.recipesEmpty")}</p>;
  return <RecipeCarousel recipes={data} label={label} />;
}
