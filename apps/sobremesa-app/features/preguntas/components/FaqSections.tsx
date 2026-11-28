import type { FaqGroup } from "@/lib/faqs";
import { t } from "@/lib/i18n";
import { FaqAccordion } from "./FaqAccordion";

/** "Preguntas Frecuentes": each category's name (its anchor is its slug) and its questions. `null` = they could not
 *  be loaded; none = nothing published yet. */
export function FaqSections({ groups }: { groups: FaqGroup[] | null }) {
  return (
    <section aria-labelledby="faq-title" className="flex min-w-0 flex-1 flex-col gap-10 lg:gap-12">
      <div className="flex flex-col gap-2">
        <h2 id="faq-title" className="font-serif text-4xl font-semibold text-tinta md:text-5xl">
          {t("faq.title")}
        </h2>
        <p className="font-cuenta text-lg font-semibold text-cafe md:text-xl">{t("faq.subtitle")}</p>
      </div>
      {!groups?.length ? (
        <p role={groups ? undefined : "alert"} className="font-cuenta text-lg text-cafe">
          {t(groups ? "faq.empty" : "faq.loadError")}
        </p>
      ) : (
        groups.map(({ category, faqs }) => (
          <section
            key={category.id}
            id={category.slug}
            aria-labelledby={`${category.slug}-title`}
            className="flex scroll-mt-8 flex-col gap-8"
          >
            <h3 id={`${category.slug}-title`} className="font-serif text-2xl font-semibold text-cafe">
              {category.name}
            </h3>
            <FaqAccordion faqs={faqs} />
          </section>
        ))
      )}
    </section>
  );
}
