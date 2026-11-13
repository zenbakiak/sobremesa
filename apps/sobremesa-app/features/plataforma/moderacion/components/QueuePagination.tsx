import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { t } from "@/lib/i18n";
import { listHref, type ListState } from "../../params";

/** Previous / "Página 2 de 5" / next, keeping the search. Nothing when everything fits in one page. */
export function QueuePagination({
  base,
  state,
  totalPages,
}: {
  base: string;
  state: Pick<ListState, "q" | "page">;
  totalPages: number;
}) {
  if (totalPages <= 1 && state.page <= 1) return null;
  return (
    <Pagination aria-label={t("moderation.pagination")}>
      <PaginationContent className="gap-4 text-lg">
        {state.page > 1 && (
          <PaginationItem>
            <PaginationPrevious href={listHref(base, { ...state, page: state.page - 1 })} className="text-lg">
              {t("recipes.previous")}
            </PaginationPrevious>
          </PaginationItem>
        )}
        <PaginationItem>
          {t("myRecipes.page", { page: state.page, pages: Math.max(totalPages, 1) })}
        </PaginationItem>
        {state.page < totalPages && (
          <PaginationItem>
            <PaginationNext href={listHref(base, { ...state, page: state.page + 1 })} className="text-lg">
              {t("recipes.next")}
            </PaginationNext>
          </PaginationItem>
        )}
      </PaginationContent>
    </Pagination>
  );
}
