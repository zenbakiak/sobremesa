/** 32 random hex characters. Not crypto.randomUUID(): browsers only have it on HTTPS or localhost, so it breaks the
 *  dev server opened by another name (e.g. http://my-host:3001 over a VPN); getRandomValues works everywhere. */
export function randomId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
