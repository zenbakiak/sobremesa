import Image from "next/image";
import { MailIcon } from "lucide-react";
import { t } from "@/lib/i18n";
import table from "@/public/faq-mesa.webp";
import { InstagramIcon } from "./InstagramIcon";

const handle = t("faq.instagramHandle");

/** "Hablemos alrededor de la mesa" (FAQContact.png), the target of /contacto: the drawing of a long table, then the
 *  invitation to write with the email and the Instagram account. On phones the drawing goes on top, smaller. */
export function FaqContact() {
  // Same variable and default as the server's mails (MAIL_CONTACT, server/mail.go); inlined at build time.
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "hola@sobremesa.eat";
  const ways = [
    { label: t("faq.email"), value: email, href: `mailto:${email}`, Icon: MailIcon, external: false },
    {
      label: t("faq.instagram"),
      value: handle,
      href: `https://www.instagram.com/${handle.replace(/^@/, "")}/`,
      Icon: InstagramIcon,
      external: true,
    },
  ];
  return (
    <section
      id="contacto"
      tabIndex={-1} // the site menu's «Contáctanos» moves focus here
      aria-labelledby="contacto-title"
      className="flex scroll-mt-8 flex-col items-center gap-10 lg:flex-row lg:gap-14 lg:pl-20"
    >
      <Image
        src={table}
        alt={t("faq.tableAlt")}
        sizes="(min-width: 64rem) 38rem, 80vw"
        className="h-auto w-4/5 max-w-152 lg:w-152 lg:shrink-0"
      />
      <div className="flex flex-col gap-4">
        <h2
          id="contacto-title"
          className="font-titulo text-3xl font-semibold tracking-wide text-tinta md:text-4xl"
        >
          {t("faq.contactTitle")}
        </h2>
        <p className="max-w-md font-cuenta text-base text-cafe">{t("faq.contactText")}</p>
        <ul className="mt-8 flex flex-col gap-6">
          {ways.map(({ label, value, href, Icon, external }) => (
            <li key={href} className="flex items-end gap-4">
              <Icon className="mb-1.5 size-7 shrink-0 text-cafe" />
              <div className="flex flex-col">
                <span className="font-serif text-xl font-semibold text-faq-enlace">{label}</span>
                <a
                  href={href}
                  {...(external && { target: "_blank", rel: "noopener" })}
                  className="rounded-sm font-cuenta text-xl break-all text-tinta hover:underline md:text-2xl"
                >
                  {value}
                </a>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
