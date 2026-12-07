import { t, tAround } from "@/lib/i18n";

/** Why a suspended person cannot sign in (PRD-25), with the site's contact address to write to; without one
 *  configured, the same notice with no address. */
export function AccountSuspended() {
  // The address of /preguntas-frecuentes (MAIL_CONTACT); inlined at build time.
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  if (!email) return t("auth.suspendedNoContact");
  const [before, after] = tAround("auth.suspended", "email");
  return (
    <>
      {before}
      <a href={`mailto:${email}`} className="underline">
        {email}
      </a>
      {after}
    </>
  );
}
