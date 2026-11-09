/** Frame of the account and sign-in pages: the content band with the page's one h1 in the section-title style. */
export function AccountPage({
  title,
  intro,
  narrow = false,
  children,
}: {
  /** Usually text; a client component when the heading follows the URL (the recipe stepper). */
  title: React.ReactNode;
  intro?: string;
  narrow?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-contenido flex-col items-center px-5 pt-12 pb-20 md:px-15">
      <div className={narrow ? "flex w-full max-w-md flex-col gap-8" : "flex w-full flex-col gap-10"}>
        <div className="flex flex-col gap-2 font-titulo text-cafe italic">
          <h1 className="text-3xl font-bold md:text-5xl">{title}</h1>
          {intro && <p className="text-xl">{intro}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}
