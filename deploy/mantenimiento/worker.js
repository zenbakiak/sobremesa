// Worker delante de la web: pasa todo al origen y, si el origen no responde (502-504, 52x de Cloudflare o error de
// red), devuelve la página de mantenimiento guardada en R2. Solo para navegación (Accept: text/html); la API y los
// recursos reciben la respuesta del origen tal cual.

const PREFIJO = "/_mantenimiento/";
const CAIDO = new Set([502, 503, 504, 520, 521, 522, 523, 524, 525, 526, 530]);

async function desdeR2(env, llave, status) {
  const obj = await env.MANTENIMIENTO.get(llave);
  if (!obj) return new Response("Sobremesa no está disponible por ahora.", { status: 503 });
  const headers = new Headers({ "cache-control": "no-store" });
  obj.writeHttpMetadata(headers);
  if (status === 503) headers.set("retry-after", "120");
  return new Response(obj.body, { status, headers });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith(PREFIJO)) return desdeR2(env, url.pathname.slice(PREFIJO.length), 200);
    const html = (req.headers.get("accept") || "").includes("text/html");
    try {
      const res = await fetch(req);
      if (!html || !CAIDO.has(res.status)) return res;
    } catch (err) {
      if (!html) throw err;
    }
    return desdeR2(env, "index.html", 503);
  },
};
