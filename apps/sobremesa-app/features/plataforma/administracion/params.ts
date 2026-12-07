// State of the admin tables (PRD-25) in their URL, like the author's lists (../params.ts):
// recipes `?q=cabrito&estado=publicada&autor=<id>&taxonomia=<id>&valores=<id>,<id>&orden=-views&pagina=2`,
// people `?q=ana&rol=editor&estado=suspendida&orden=name&pagina=2`. Tested in params.test.ts.

import type { RecipeStatus, Role } from "@sobremesa/shared";
import { STATUS_PARAM } from "../params";

type SearchParams = Record<string, string | string[] | undefined>;

export const ROLES: Role[] = ["reader", "author", "editor", "admin"];
export const RECIPE_SORTS = ["title", "updated", "views", "likes"] as const;
export const USER_SORTS = ["name", "email", "created"] as const;

/** The people's account states, with their value in the URL and in the server's `status`. */
export const USER_STATUS_PARAM = { active: "activa", suspended: "suspendida", deleted: "cancelada" } as const;
export type UserStatus = keyof typeof USER_STATUS_PARAM;

/** The statuses the recipes table filters by (PRD-25, privacy): drafts are never listed, and with none the server
 *  lists those in review and published. A `draft` is never sent: an old `estado=borrador` reads as no filter. */
export const RECIPE_FILTER_STATUSES = [
  "in_review",
  "published",
  "archived",
] as const satisfies readonly RecipeStatus[];
export type RecipeFilterStatus = (typeof RECIPE_FILTER_STATUSES)[number];

export type RecipeListState = {
  q: string;
  status: RecipeFilterStatus | "";
  author: string;
  taxonomy: string;
  terms: string[];
  sort: string;
  page: number;
};
export type UserListState = {
  q: string;
  role: Role | "";
  status: UserStatus | "";
  sort: string;
  page: number;
};

export const RECIPES_BASE = "/plataforma/administracion/recetas";
export const USERS_BASE = "/plataforma/administracion/usuarios";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
const keyOf = <K extends string>(map: Record<K, string>, value: string) =>
  (Object.keys(map) as K[]).find((k) => map[k] === value) ?? "";
const pageOf = (v: string) => Math.max(1, Number.parseInt(v, 10) || 1);
/** A known sort key, with or without the leading `-`; anything else is the server's default (""). */
const sortOf = (v: string, keys: readonly string[]) => (keys.includes(v.replace(/^-/, "")) ? v : "");

export function parseRecipeParams(sp: SearchParams): RecipeListState {
  return {
    q: one(sp.q),
    status: RECIPE_FILTER_STATUSES.find((s) => STATUS_PARAM[s] === one(sp.estado)) ?? "",
    author: one(sp.autor),
    taxonomy: one(sp.taxonomia),
    terms: one(sp.valores).split(",").filter(Boolean),
    sort: sortOf(one(sp.orden), RECIPE_SORTS),
    page: pageOf(one(sp.pagina)),
  };
}

export function parseUserParams(sp: SearchParams): UserListState {
  const role = one(sp.rol);
  return {
    q: one(sp.q),
    role: ROLES.includes(role as Role) ? (role as Role) : "",
    status: keyOf(USER_STATUS_PARAM, one(sp.estado)),
    sort: sortOf(one(sp.orden), USER_SORTS),
    page: pageOf(one(sp.pagina)),
  };
}

function href(base: string, params: Record<string, string | number>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v && !(k === "pagina" && v === 1)) sp.set(k, String(v));
  const qs = sp.toString();
  return qs ? `${base}?${qs}` : base;
}

export const recipesHref = (s: RecipeListState) =>
  href(RECIPES_BASE, {
    q: s.q,
    estado: s.status && STATUS_PARAM[s.status],
    autor: s.author,
    taxonomia: s.taxonomy,
    valores: s.terms.join(","),
    orden: s.sort,
    pagina: s.page,
  });

export const usersHref = (s: UserListState) =>
  href(USERS_BASE, {
    q: s.q,
    rol: s.role,
    estado: s.status && USER_STATUS_PARAM[s.status],
    orden: s.sort,
    pagina: s.page,
  });

/** The next sort when a column header is pressed: its key ascending, then descending, then the default. */
export function nextSort(current: string, key: string) {
  if (current === key) return `-${key}`;
  if (current === `-${key}`) return "";
  return key;
}
