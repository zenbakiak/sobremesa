import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { t } from "@/lib/i18n";

/** Previous / "Página 2 de 5" / next of an admin table, keeping its filters. Nothing when everything fits. */
export function TablePagination({
  page,
  totalPages,
  hrefFor,
}: {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
}) {
  if (totalPages <= 1 && page <= 1) return null;
  return (
    <Pagination>
      <PaginationContent className="gap-4">
        {page > 1 && (
          <PaginationItem>
            <PaginationPrevious href={hrefFor(page - 1)}>{t("recipes.previous")}</PaginationPrevious>
          </PaginationItem>
        )}
        <PaginationItem>{t("admin.page", { page, total: Math.max(totalPages, 1) })}</PaginationItem>
        {page < totalPages && (
          <PaginationItem>
            <PaginationNext href={hrefFor(page + 1)}>{t("recipes.next")}</PaginationNext>
          </PaginationItem>
        )}
      </PaginationContent>
    </Pagination>
  );
}
