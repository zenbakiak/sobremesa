import { cn } from "@/lib/utils";

/** Title and subtitle of a home section (Figma 247:115816, 247:115827): Playfair italic in café.
 *  The subtitle is regular in "Sabores que cuentan historias" and medium in "El origen del sazón".
 *  Pages without a design of their own (/recetas) reuse it as their h1. */
export function SectionHeading({
  as: Heading = "h2",
  id,
  title,
  subtitle,
  subtitleWeight = "normal",
  className,
}: {
  as?: "h1" | "h2";
  id: string;
  title: string;
  subtitle: string;
  subtitleWeight?: "normal" | "medium";
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-2 font-titulo text-cafe italic", className)}>
      <Heading id={id} className="text-3xl font-bold md:text-5xl">
        {title}
      </Heading>
      <p
        className={cn(
          "text-xl md:text-subtitulo",
          subtitleWeight === "medium" ? "font-medium" : "font-normal",
        )}
      >
        {subtitle}
      </p>
    </div>
  );
}
