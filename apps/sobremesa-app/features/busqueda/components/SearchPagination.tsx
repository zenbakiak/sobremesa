import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { t } from "@/lib/i18n";
import { searchHref, type SearchState } from "../params";

/** Previous / "Página 2" / next. The search API only says whether there is a next page, not how many there are. */
export function SearchPagination({ state, hasMore }: { state: SearchState; hasMore: boolean }) {
  if (state.page <= 1 && !hasMore) return null;
  return (
    <Pagination aria-label={t("search.pagination")}>
      <PaginationContent className="gap-4 text-lg">
        {state.page > 1 && (
          <PaginationItem>
            <PaginationPrevious
              href={searchHref({ ...state, page: state.page - 1 })}
              className="text-lg"
              rel="prev"
            >
              {t("recipes.previous")}
            </PaginationPrevious>
          </PaginationItem>
        )}
        <PaginationItem>{t("search.page", { page: state.page })}</PaginationItem>
        {hasMore && (
          <PaginationItem>
            <PaginationNext
              href={searchHref({ ...state, page: state.page + 1 })}
              className="text-lg"
              rel="next"
            >
              {t("recipes.next")}
            </PaginationNext>
          </PaginationItem>
        )}
      </PaginationContent>
    </Pagination>
  );
}
