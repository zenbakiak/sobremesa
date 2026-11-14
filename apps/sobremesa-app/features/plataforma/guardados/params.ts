// State of /plataforma/guardados in its URL (PRD-11 §9): `?pestana=corazones&tipo=recuerdos&pagina=2`. Hearts are
// listed per type by the server (likes/mine), so each tab shows recipes or memories, 25 a page. Tested in
// params.test.ts.

export const SAVED_BASE = "/plataforma/guardados";

/** Guardados (`bookmarks`) or Corazones (`likes`); recipes or memories (`notes`). */
export type SavedTab = "saved" | "hearts";
export type SavedType = "recipes" | "notes";
export type SavedState = { tab: SavedTab; type: SavedType; page: number };

/** Their values in the URL (Spanish, like the rest of it); the first of each is the default. */
export const TAB_PARAM: Record<SavedTab, string> = { saved: "guardados", hearts: "corazones" };
export const TYPE_PARAM: Record<SavedType, string> = { recipes: "recetas", notes: "recuerdos" };
export const SAVED_TABS = Object.keys(TAB_PARAM) as SavedTab[];
export const SAVED_TYPES = Object.keys(TYPE_PARAM) as SavedType[];

type SearchParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function parseSavedParams(sp: SearchParams): SavedState {
  const page = /^\d+$/.test(first(sp.pagina)) ? Number(first(sp.pagina)) : 1;
  return {
    tab: SAVED_TABS.find((tab) => TAB_PARAM[tab] === first(sp.pestana)) ?? "saved",
    type: SAVED_TYPES.find((type) => TYPE_PARAM[type] === first(sp.tipo)) ?? "recipes",
    page: page >= 1 ? page : 1,
  };
}

/** The address of a state; defaults and page 1 are left out so each state has one URL. */
export function savedHref({ tab = "saved", type = "recipes", page = 1 }: Partial<SavedState>) {
  const params = new URLSearchParams();
  if (tab !== "saved") params.set("pestana", TAB_PARAM[tab]);
  if (type !== "recipes") params.set("tipo", TYPE_PARAM[type]);
  if (page > 1) params.set("pagina", String(page));
  const qs = params.toString();
  return qs ? `${SAVED_BASE}?${qs}` : SAVED_BASE;
}
