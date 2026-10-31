import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { t } from "@/lib/i18n";
import { recipesHref } from "../filters";

/** Previous / "Página 2 de 5" / next, keeping the filter. Nothing when everything fits on one page. */
export function RecipePagination({
  page,
  totalPages,
  refs,
}: {
  page: number;
  totalPages: number;
  refs: string[];
}) {
  if (totalPages <= 1) return null;
  return (
    <Pagination aria-label={t("recipes.pagination")}>
      <PaginationContent className="gap-4 text-lg">
        {page > 1 && (
          <PaginationItem>
            <PaginationPrevious href={recipesHref({ page: page - 1, refs })} className="text-lg" rel="prev">
              {t("recipes.previous")}
            </PaginationPrevious>
          </PaginationItem>
        )}
        <PaginationItem>
          {t("recipes.pageOf", { page: Math.min(page, totalPages), total: totalPages })}
        </PaginationItem>
        {page < totalPages && (
          <PaginationItem>
            <PaginationNext href={recipesHref({ page: page + 1, refs })} className="text-lg" rel="next">
              {t("recipes.next")}
            </PaginationNext>
          </PaginationItem>
        )}
      </PaginationContent>
    </Pagination>
  );
}
