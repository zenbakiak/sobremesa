import type PocketBase from "pocketbase";
import type { HeroSlide } from "@sobremesa/shared";
import { serverPb } from "@/lib/pb";

/** List options for the home hero: active slides in their order. The API rules already hide inactive ones from
 *  anyone but admins; the filter keeps them off the home for an admin too. */
export const heroSlidesQuery = { filter: "active = true", sort: "order,created" };

/** The hero slides for the home. A PocketBase error yields none (the static hero shows) instead of breaking the page. */
export async function getHeroSlides(pb: PocketBase = serverPb()): Promise<HeroSlide[]> {
  try {
    return await pb.collection("hero_slides").getFullList<HeroSlide>(heroSlidesQuery);
  } catch (err) {
    console.error("home: could not list the hero slides", err);
    return [];
  }
}
