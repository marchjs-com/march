// git-proxy: a Cloudflare Worker that lets march/git in a page talk to github.com's git endpoints, which send no CORS
// headers. It forwards ONLY:
//   GET  /github.com/<owner>/<repo>[.git]/info/refs?service=git-upload-pack|git-receive-pack
//   POST /github.com/<owner>/<repo>[.git]/git-upload-pack | git-receive-pack
//   POST /github.com/login/device/code, /github.com/login/oauth/access_token   (OAuth device flow)
// to https://github.com, only for the allowed page origins, with only the headers git needs. Nothing is logged or
// stored: no bodies, no tokens, no URLs (the Worker has no console calls and no bindings). Requests are streamed.
//
// Deploy (infra, not done by the build): `wrangler deploy` in this folder; set ALLOWED_ORIGINS in wrangler.toml.

const GIT = /^\/github\.com\/[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}\/(info\/refs|git-upload-pack|git-receive-pack)$/;
const LOGIN = /^\/github\.com\/login\/(device\/code|oauth\/access_token)$/;
const SERVICES = new Set(["git-upload-pack", "git-receive-pack"]);
const PASS_REQ = ["accept", "content-type", "authorization", "git-protocol", "content-encoding"];
const PASS_RES = ["content-type", "cache-control", "www-authenticate", "content-encoding"];
const MAX_BODY = 512 * 1024 * 1024;

/** Which requests the proxy forwards; returns the upstream URL or a reason it refuses. */
export function route(method, url) {
  const u = new URL(url);
  const path = u.pathname;
  if (LOGIN.test(path)) return method === "POST" && !u.search ? { upstream: "https://github.com" + path.slice("/github.com".length) } : { refuse: 405 };
  const m = GIT.exec(path);
  if (!m) return { refuse: 404 };
  if (m[1] === "info/refs") {
    const svc = u.searchParams.get("service");
    if (method !== "GET" || !SERVICES.has(svc) || [...u.searchParams.keys()].length !== 1) return { refuse: 400 };
    return { upstream: `https://github.com${path.slice("/github.com".length)}?service=${svc}` };
  }
  if (method !== "POST" || u.search) return { refuse: 405 };
  return { upstream: "https://github.com" + path.slice("/github.com".length) };
}

function allowed(origin, env) {
  const list = String(env?.ALLOWED_ORIGINS ?? "https://marchjs.com,https://www.marchjs.com").split(",").map((s) => s.trim()).filter(Boolean);
  if (!origin) return false;
  if (list.includes(origin)) return true;
  // local development of the site and of March projects
  return env?.ALLOW_LOCALHOST !== "false" && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}
const cors = (origin) => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept, Git-Protocol",
  "Access-Control-Expose-Headers": "Content-Type, WWW-Authenticate",
  "Access-Control-Max-Age": "86400",
  Vary: "Origin",
});

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    if (!allowed(origin, env)) return new Response("origin not allowed", { status: 403 });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
    const r = route(request.method, request.url);
    if (r.refuse) return new Response("not a git endpoint", { status: r.refuse, headers: cors(origin) });
    const len = Number(request.headers.get("Content-Length") ?? 0);
    if (len > MAX_BODY) return new Response("too large", { status: 413, headers: cors(origin) });
    const headers = new Headers({ "User-Agent": "git/2.45 march-git-proxy" });
    for (const h of PASS_REQ) { const v = request.headers.get(h); if (v) headers.set(h, v); }
    let res;
    try {
      res = await fetch(r.upstream, { method: request.method, headers, body: request.method === "POST" ? request.body : undefined, redirect: "manual" });
    } catch {
      return new Response("upstream unreachable", { status: 502, headers: cors(origin) });
    }
    const out = new Headers(cors(origin));
    for (const h of PASS_RES) { const v = res.headers.get(h); if (v) out.set(h, v); }
    // a redirect would leave github.com: never follow or forward it
    if (res.status >= 300 && res.status < 400) return new Response("redirect refused", { status: 502, headers: out });
    return new Response(res.body, { status: res.status, headers: out });
  },
};
