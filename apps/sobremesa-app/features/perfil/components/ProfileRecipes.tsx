import type { RecipeCardData } from "@/components/RecipeCard";
import { RecipeLightCard } from "@/components/RecipeLightCard";
import type { ProfileSection } from "../params";
import type { SectionPage } from "../queries";
import { ProfilePagination } from "./ProfilePagination";

/** The light cards of "Mis recetas" or of the favorites (Profile-*.png), four across on desktop, with their pages;
 *  `empty` when there are none at all. */
export function ProfileRecipes({
  id,
  section,
  list,
  empty,
}: {
  id: string;
  section: ProfileSection;
  list: SectionPage<RecipeCardData>;
  empty: string;
}) {
  return (
    <>
      {list.items.length > 0 ? (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {list.items.map((recipe) => (
            <li key={recipe.id}>
              <RecipeLightCard
                recipe={recipe}
                sizes="(min-width: 64rem) 20rem, (min-width: 40rem) 45vw, 90vw"
              />
            </li>
          ))}
        </ul>
      ) : (
        list.totalItems === 0 && <p className="text-xl text-cafe italic">{empty}</p>
      )}
      <ProfilePagination id={id} section={section} page={list.page} totalPages={list.totalPages} />
    </>
  );
}
