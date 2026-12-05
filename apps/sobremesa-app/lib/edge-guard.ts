// Node only (instrumentation.ts): applies edgeCacheControl (lib/cache.ts) to every response as its status is written,
// the one moment both the status and the headers set by the proxy are known. Tested in edge-guard.test.ts.
import { ServerResponse } from "node:http";
import { edgeCacheControl } from "./cache";

type Response = Pick<ServerResponse, "getHeader" | "setHeader" | "removeHeader" | "writeHead">;

/** Wraps `writeHead` of `proto` (Node's ServerResponse by default), which Node calls for every response, explicit
 *  or not, before the first byte. */
export function guardEdgeCache(proto: Response = ServerResponse.prototype) {
  const writeHead = proto.writeHead;
  proto.writeHead = function (this: Response, status: number, ...rest: unknown[]) {
    const cacheControl = edgeCacheControl(
      status,
      this.getHeader("Cache-Control"),
      this.getHeader("Content-Type"),
    );
    if (cacheControl) {
      this.setHeader("Cache-Control", cacheControl);
      this.removeHeader("Cache-Tag");
    }
    return (writeHead as (...args: unknown[]) => ServerResponse).call(this, status, ...rest);
  } as Response["writeHead"];
}
