const BASE = "http://sobremesa.invalid";
const unsafe = /[\u0000-\u001F\u007F\\]/;

/** Where to go after signing in: `next` when it is a path of this site ("/cuenta/perfil?x=1"), "/" otherwise.
 *  Instead of a list of bad prefixes, the value is resolved against a fixed origin and kept only if it stays on it.
 *  Control characters and backslashes are refused first, raw or percent-encoded: browsers drop tabs and newlines
 *  from URLs and read "\" as "/", so "/\t/evil.example" or "/\\evil.example" would become "//evil.example". */
export function safeNext(next: string | string[] | undefined | null): string {
  const value = Array.isArray(next) ? next[0] : next;
  try {
    if (!isLocalPath(value)) return "/";
    const url = new URL(value, BASE);
    const result = `${url.pathname}${url.search}${url.hash}`;
    // Resolving "." and ".." can itself produce "//evil.example" ("/.//evil.example"): the result must pass too.
    return url.origin === BASE && isLocalPath(result) ? result : "/";
  } catch {
    return "/"; // malformed percent-encoding (decodeURIComponent throws)
  }
}

/** A path of this site, raw and percent-decoded: starts with one "/", no "\\" and no control characters. */
function isLocalPath(value: string | null | undefined): value is string {
  if (!value?.startsWith("/") || value.startsWith("//")) return false;
  return (
    !unsafe.test(value) &&
    !unsafe.test(decodeURIComponent(value)) &&
    !decodeURIComponent(value).startsWith("//")
  );
}

/** The sign-in or sign-up page that comes back to `next` afterwards (no `?next=` for the home page). */
export function authHref(page: "/entrar" | "/registro", next: string) {
  return next === "/" ? page : `${page}?next=${encodeURIComponent(next)}`;
}

/** Where an account page sends someone without a session: home if they just signed out (here or in another tab),
 *  otherwise to sign in and back. */
export function noSessionRedirect(hadSession: boolean, pathname: string) {
  return hadSession ? "/" : authHref("/entrar", pathname);
}
