import { cacheLife, cacheTag } from "next/cache";
import type { HeroSlide } from "@sobremesa/shared";
import { publicLife, publicRead, tags } from "@/lib/cache";
import { serverPb } from "@/lib/pb";

/** List options for the home hero: active slides in their order. The API rules already hide inactive ones from
 *  anyone but admins; the filter keeps them off the home for an admin too. */
export const heroSlidesQuery = { filter: "active = true", sort: "order,created" };

/** The hero slides for the home. A PocketBase error yields none (the static hero shows) instead of breaking the page.
 * With the edge on it is thrown instead (lib/cache.ts publicRead). */
export const getHeroSlides = (): Promise<HeroSlide[]> =>
  publicRead(cachedHeroSlides, [], "home: could not list the hero slides");

async function cachedHeroSlides() {
  "use cache";
  cacheLife(publicLife);
  cacheTag(tags.slides);
  return serverPb().collection("hero_slides").getFullList<HeroSlide>(heroSlidesQuery);
}
