// /plataforma/portada (PRD-14): the home hero slides, read and written by admins with the SDK. The API rules let
// only admins write and give them the inactive ones too (docs/api.md); anyone else gets the active ones at most.

import { queryOptions } from "@tanstack/react-query";
import type { HeroSlide } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import { type SlideValues, slideFormData } from "./schema";

export const SLIDES_KEY = ["hero_slides"] as const;

/** Every slide, in the order the home shows them. */
export const slidesQuery = () =>
  queryOptions({
    queryKey: SLIDES_KEY,
    queryFn: () =>
      pb().collection("hero_slides").getFullList<HeroSlide>({ sort: "order,created", requestKey: null }),
  });

export const slideQuery = (id: string) =>
  queryOptions({
    queryKey: [...SLIDES_KEY, id],
    queryFn: () => pb().collection("hero_slides").getOne<HeroSlide>(id, { requestKey: null }),
  });

/** Creates the slide, or updates the one with `id`. */
export function saveSlide(values: SlideValues, id?: string) {
  const body = slideFormData(values);
  const slides = pb().collection("hero_slides");
  return id ? slides.update<HeroSlide>(id, body) : slides.create<HeroSlide>(body);
}

export const deleteSlide = (id: string) => pb().collection("hero_slides").delete(id);
