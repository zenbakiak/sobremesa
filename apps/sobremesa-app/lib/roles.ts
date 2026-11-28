// What each role may do in the author platform (/plataforma). The web only hides; the API rules and the hooks of
// server/recipes.go are what deny (AGENTS.md). Tested in roles.test.ts.

import type { Role } from "@sobremesa/shared";

/** Writes recipes and memories: every role but `reader` (the createRule of `recipes`). */
export const canWrite = (role: Role | undefined) => !!role && role !== "reader";

/** Moderates what is in review: editors and admins. */
export const canModerate = (role: Role | undefined) => role === "editor" || role === "admin";

/** Manages the site itself (the home's hero slides, PRD-14): admins only. */
export const canAdmin = (role: Role | undefined) => role === "admin";

/** The checks by name, for server layouts that can't pass a function to a client component (RequireRole). */
export const permissions = { write: canWrite, moderate: canModerate, admin: canAdmin };
export type Permission = keyof typeof permissions;
