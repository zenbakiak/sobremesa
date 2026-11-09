"use client";

import { type Permission, permissions } from "@/lib/roles";
import { useSession } from "@/lib/session";

/** Shows `children` only to a signed-in person whose role has the permission `allow` (lib/roles.ts), `fallback`
 *  otherwise. Goes inside RequireSession, which handles the missing session. It only hides: the server denies the
 *  data. */
export function RequireRole({
  allow,
  fallback,
  children,
}: {
  allow: Permission;
  fallback: React.ReactNode;
  children: React.ReactNode;
}) {
  const session = useSession();
  if (!session) return null;
  return permissions[allow](session.role) ? children : fallback;
}
