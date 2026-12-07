import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import type { I18nText, RecipeStatus, Role } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import type { RecipeListState, UserListState } from "./params";

// The admin tables (PRD-25) over the server's own routes (docs/api.md, "Administración de recetas y personas"):
// lists with stats and counts, and batches that answer which records failed and why.

export type AdminRecipe = {
  id: string;
  slug: string;
  title: string;
  cover: string;
  status: RecipeStatus;
  author: { id: string; name: string; avatar: string } | null;
  terms: { id: string; name: I18nText; taxonomy: string }[];
  updated: string;
  impressions: number;
  views: number;
  likes: number;
  saves: number;
  memories: number;
};

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  avatar: string;
  role: Role;
  suspended: boolean;
  deleted: boolean;
  verified: boolean;
  created: string;
  recipes: number;
  memories: number;
};

export type Page<T> = { items: T[]; page: number; perPage: number; totalItems: number; totalPages: number };
export type BatchResult = { ok: string[]; failed: { id: string; error: string }[] };
export type RecipeAction = "status" | "add_term" | "remove_term" | "author";
export type UserAction = "role" | "suspend" | "unsuspend";

export const ADMIN_KEY = ["admin"] as const;

const list = <T>(path: string, query: Record<string, string | number>) =>
  pb().send<Page<T>>(`/api/sobremesa/admin/${path}`, {
    query: Object.fromEntries(Object.entries(query).filter(([, v]) => v !== "")),
    requestKey: null,
  });

export const adminRecipesQuery = (s: RecipeListState) =>
  queryOptions({
    queryKey: [...ADMIN_KEY, "recipes", s],
    queryFn: () =>
      list<AdminRecipe>("recipes", {
        q: s.q,
        status: s.status,
        author: s.author,
        terms: s.terms.join(","),
        sort: s.sort,
        page: s.page,
      }),
    placeholderData: keepPreviousData,
  });

export const adminUsersQuery = (s: Pick<UserListState, "q"> & Partial<UserListState>, perPage = 25) =>
  queryOptions({
    queryKey: [...ADMIN_KEY, "users", s, perPage],
    queryFn: () =>
      list<AdminUser>("users", {
        q: s.q,
        role: s.role ?? "",
        status: s.status ?? "",
        sort: s.sort ?? "",
        page: s.page ?? 1,
        perPage,
      }),
    placeholderData: keepPreviousData,
  });

const batch = (path: string, ids: string[], action: string, value?: string) =>
  pb().send<BatchResult>(`/api/sobremesa/admin/${path}/batch`, {
    method: "POST",
    body: { ids, action, ...(value !== undefined && { value }) },
  });

export const batchRecipes = ({
  ids,
  action,
  value,
}: {
  ids: string[];
  action: RecipeAction;
  value: string;
}) => batch("recipes", ids, action, value);

export const batchUsers = ({ ids, action, value }: { ids: string[]; action: UserAction; value?: string }) =>
  batch("users", ids, action, value);

/** One person's role or suspension, through the collections API (an admin can't demote or suspend themself: 400). */
export const updateUser = ({ id, patch }: { id: string; patch: { role: Role } | { suspended: boolean } }) =>
  pb().collection("users").update(id, patch);
