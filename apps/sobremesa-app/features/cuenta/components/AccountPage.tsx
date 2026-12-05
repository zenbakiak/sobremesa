/** Frame of the account and sign-in pages: the content band with the page's one h1 in the section-title style. */
export function AccountPage({
  title,
  intro,
  back,
  aside,
  narrow = false,
  children,
}: {
  /** Usually text; a client component when the heading follows the URL (the recipe stepper). */
  title: React.ReactNode;
  intro?: string;
  /** A link above the title back to where the page hangs from (the Configuración index, PRD-24). */
  back?: React.ReactNode;
  /** Beside the title: an action ("Configurar cuenta") or a badge (the viewer's role in Configuración). */
  aside?: React.ReactNode;
  narrow?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="contenedor flex flex-col items-center pt-12 pb-20">
      <div className={narrow ? "flex w-full max-w-md flex-col gap-8" : "flex w-full flex-col gap-10"}>
        <div className="flex flex-col gap-2 text-cafe">
          {back}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <h1 className="font-titulo text-3xl font-bold italic md:text-5xl">{title}</h1>
            {aside}
          </div>
          {intro && <p className="font-titulo text-xl italic">{intro}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}
