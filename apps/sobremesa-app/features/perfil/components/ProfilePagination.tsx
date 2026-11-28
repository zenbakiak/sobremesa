import Link from "next/link";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { t } from "@/lib/i18n";
import { sectionHref, type ProfileSection } from "../params";

/** Previous / "Página 2 de 5" / next of a section. Past the last page it says so and links to the last one; nothing
 *  when everything fits on one page. */
export function ProfilePagination({
  id,
  section,
  page,
  totalPages,
}: {
  id: string;
  section: ProfileSection;
  page: number;
  totalPages: number;
}) {
  if (page > totalPages && totalPages > 0)
    return (
      <p role="status" className="text-lg text-cafe italic">
        {t("perfil.outOfRange", { page })}{" "}
        <Link
          href={sectionHref(id, section, totalPages)}
          className="text-secondary not-italic underline underline-offset-4"
        >
          {t("perfil.lastPage")}
        </Link>
      </p>
    );
  if (totalPages <= 1) return null;
  return (
    <Pagination aria-label={t("perfil.pagination")}>
      <PaginationContent className="gap-4 text-lg">
        {page > 1 && (
          <PaginationItem>
            <PaginationPrevious href={sectionHref(id, section, page - 1)} className="text-lg" rel="prev">
              {t("recipes.previous")}
            </PaginationPrevious>
          </PaginationItem>
        )}
        <PaginationItem>{t("recipes.pageOf", { page, total: totalPages })}</PaginationItem>
        {page < totalPages && (
          <PaginationItem>
            <PaginationNext href={sectionHref(id, section, page + 1)} className="text-lg" rel="next">
              {t("recipes.next")}
            </PaginationNext>
          </PaginationItem>
        )}
      </PaginationContent>
    </Pagination>
  );
}
