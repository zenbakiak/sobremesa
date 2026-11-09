import { pb } from "@/lib/pb";
import type { Role } from "@sobremesa/shared";

/** A JWT that PocketBase's auth store accepts as valid (it only reads `exp`); the signature is never checked here. */
function fakeToken() {
  const part = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, "");
  return `${part({ alg: "HS256", typ: "JWT" })}.${part({ exp: Math.floor(Date.now() / 1000) + 3600 })}.firma`;
}

/** Signs the browser client in as a `users` record, without the network. */
export function signInAs(record: { id: string; name: string; email?: string; role?: Role }) {
  pb().authStore.save(fakeToken(), {
    collectionId: "_pb_users_auth_",
    collectionName: "users",
    email: "ana@ejemplo.mx",
    ...record,
  });
}
