import type { FaqGroup } from "@/lib/faqs";
import { navLabel } from "@/lib/faqs";
import { t } from "@/lib/i18n";

/** "Ir a la sección": a link to each category with questions (its short label) and, last, to the contact. Sticky
 *  beside the questions on desktop; on phones, a row that scrolls sideways. */
export function FaqNav({ groups }: { groups: FaqGroup[] }) {
  const links = [
    ...groups.map((g) => ({ href: `#${g.category.slug}`, label: navLabel(g.category) })),
    { href: "#contacto", label: t("faq.contact") },
  ];
  return (
    <nav aria-labelledby="faq-nav" className="lg:sticky lg:top-8 lg:w-77 lg:shrink-0 lg:self-start">
      <h2 id="faq-nav" className="font-serif text-2xl font-semibold text-cafe">
        {t("faq.nav")}
      </h2>
      <ul className="-mx-5 mt-4 flex gap-6 overflow-x-auto px-5 pb-2 lg:mx-0 lg:mt-5 lg:flex-col lg:gap-3 lg:overflow-visible lg:p-0">
        {links.map((l) => (
          <li key={l.href} className="shrink-0">
            <a
              href={l.href}
              className="rounded-sm font-cuenta text-lg font-semibold text-faq-enlace hover:underline"
            >
              {l.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
