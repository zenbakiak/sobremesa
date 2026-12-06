import { SectionHeading } from "@/components/SectionHeading";
import { t } from "@/lib/i18n";
import { HomeRecipes } from "./HomeRecipes";

/** "Sabores que cuentan historias" (Figma 247:115816): heading and recipe coverflow, or an empty state. */
export function RecipesSection() {
  return (
    <section
      aria-labelledby="inicio-recetas"
      className="mx-auto flex w-full max-w-contenido flex-col items-center gap-7.5 overflow-x-hidden px-5 pt-15 pb-20 text-center"
    >
      <SectionHeading
        id="inicio-recetas"
        title={t("home.recipesTitle")}
        subtitle={t("home.recipesSubtitle")}
      />
      <HomeRecipes label={t("home.recipesTitle")} />
    </section>
  );
}
