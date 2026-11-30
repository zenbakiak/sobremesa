/** A page's query string in a stable order, from the address (useSearchParams) or from the `searchParams` the server
 *  rendered it with, so that both can be compared (components/SearchSync.tsx). */
export function sortedQuery(params: URLSearchParams | Record<string, string | string[] | undefined>): string {
  const query = new URLSearchParams();
  const entries = params instanceof URLSearchParams ? [...params] : Object.entries(params);
  for (const [key, value] of entries) for (const v of [value ?? []].flat()) query.append(key, v);
  query.sort();
  return query.toString();
}
