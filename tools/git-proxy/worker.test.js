// git-proxy: only git's smart-HTTP and the device-flow endpoints of github.com are forwarded, only for allowed origins,
// only with the headers git needs; redirects are refused; the Worker never logs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { default: worker, route } = await import("./worker.js");
const ORIGIN = "https://marchjs.com";

test("route: git endpoints and device flow only", () => {
  assert.equal(route("GET", "https://p/github.com/a/b.git/info/refs?service=git-upload-pack").upstream, "https://github.com/a/b.git/info/refs?service=git-upload-pack");
  assert.equal(route("POST", "https://p/github.com/a/b/git-receive-pack").upstream, "https://github.com/a/b/git-receive-pack");
  assert.equal(route("POST", "https://p/github.com/login/device/code").upstream, "https://github.com/login/device/code");
  assert.equal(route("GET", "https://p/github.com/a/b/info/refs?service=evil").refuse, 400);
  assert.equal(route("GET", "https://p/github.com/a/b/info/refs?service=git-upload-pack&x=1").refuse, 400);
  assert.equal(route("GET", "https://p/github.com/a/b/git-upload-pack").refuse, 405);
  assert.equal(route("GET", "https://p/github.com/a/b/settings").refuse, 404);
  assert.equal(route("GET", "https://p/evil.com/a/b/info/refs?service=git-upload-pack").refuse, 404);
  assert.equal(route("POST", "https://p/github.com/a/../../x/git-upload-pack").refuse, 404);
  assert.equal(route("GET", "https://p/github.com/login/device/code").refuse, 405);
});

test("fetch: origin check, CORS headers, header filtering, no redirects, no logging", async () => {
  const calls = [];
  globalThis.fetch = async (url, init) => { calls.push({ url, init }); return new Response("ok", { status: 200, headers: { "Content-Type": "application/x-git-upload-pack-advertisement", "Set-Cookie": "x=1" } }); };
  const req = (url, o = {}) => new Request(url, { headers: { Origin: ORIGIN, ...o.headers }, method: o.method ?? "GET", body: o.body });
  assert.equal((await worker.fetch(new Request("https://p/github.com/a/b/info/refs?service=git-upload-pack", { headers: { Origin: "https://evil.example" } }), {})).status, 403);
  const pre = await worker.fetch(req("https://p/github.com/a/b/git-upload-pack", { method: "OPTIONS" }), {});
  assert.equal(pre.status, 204); assert.equal(pre.headers.get("Access-Control-Allow-Origin"), ORIGIN);
  const r = await worker.fetch(req("https://p/github.com/a/b/info/refs?service=git-upload-pack", { headers: { Authorization: "Basic eDp5", Cookie: "c=1", "X-Other": "1" } }), {});
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("Set-Cookie"), null);
  assert.equal(r.headers.get("Access-Control-Allow-Origin"), ORIGIN);
  const sent = calls[0].init.headers;
  assert.equal(sent.get("authorization"), "Basic eDp5");
  assert.equal(sent.get("cookie"), null); assert.equal(sent.get("x-other"), null);
  assert.equal(calls[0].init.redirect, "manual");
  assert.equal((await worker.fetch(new Request("https://p/github.com/a/b/info/refs?service=git-upload-pack", { headers: { Origin: "http://localhost:5185" } }), {})).status, 200);
  assert.equal((await worker.fetch(new Request("https://p/github.com/a/b/info/refs?service=git-upload-pack", { headers: { Origin: "http://localhost:5185" } }), { ALLOW_LOCALHOST: "false" })).status, 403);
  globalThis.fetch = async () => new Response(null, { status: 302, headers: { Location: "https://evil.example" } });
  const red = await worker.fetch(req("https://p/github.com/a/b/info/refs?service=git-upload-pack"), {});
  assert.equal(red.status, 502); assert.equal(red.headers.get("Location"), null);
  assert.doesNotMatch(readFileSync(new URL("./worker.js", import.meta.url), "utf8"), /console\./);
});
