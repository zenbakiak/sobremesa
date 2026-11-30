import { cacheLife, cacheTag } from "next/cache";
import type { Faq, FaqCategory } from "@sobremesa/shared";
import { type FaqGroup, groupFaqs } from "@/lib/faqs";
import { publicLife, publicRead, tags } from "@/lib/cache";
import { serverPb } from "@/lib/pb";

/** The questions of /preguntas-frecuentes (PRD-16): active ones, grouped by category. The API rules already hide
 *  inactive ones from anyone but admins; the filter keeps them off the page for an admin too. A PocketBase error
 *  yields `null` (the page says so) instead of breaking the hero and the contact. With the edge on it is thrown instead (lib/cache.ts publicRead). */
export const getFaqGroups = (): Promise<FaqGroup[] | null> =>
  publicRead(cachedFaqGroups, null, "faq: could not list the questions");

async function cachedFaqGroups() {
  "use cache";
  cacheLife(publicLife);
  cacheTag(tags.faq);
  const pb = serverPb();
  const [categories, faqs] = await Promise.all([
    pb.collection("faq_categories").getFullList<FaqCategory>({ sort: "order,created" }),
    pb.collection("faqs").getFullList<Faq>({ filter: "active = true", sort: "order,created" }),
  ]);
  return groupFaqs(categories, faqs);
}
