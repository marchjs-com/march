// Headless Chrome / Edge over the DevTools protocol, the smallest part the eval needs: a local server that serves the
// files of one sample from memory, a fresh page per sample, evaluate, and the page's errors. No dependencies (Node's
// WebSocket and fetch). Browser: $BROWSER_PATH, else Edge / Chrome / Chromium in the usual places.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, extname } from "node:path";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };

export const BROWSERS = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge",
];

/** The browser to use, or null. */
export function findBrowser() {
  return [process.env.BROWSER_PATH, ...BROWSERS].filter(Boolean).find((p) => existsSync(p)) ?? null;
}

/**
 * Starts the browser and the server. `site.set(files)` replaces what the server serves ({ "/index.html": text, … });
 * `page.open(path)` loads a page from a fresh state and resolves when it has loaded; `page.ev(expr, ms)` evaluates
 * (awaits promises, returns by value); `page.errors` collects uncaught exceptions and console.error lines since open.
 */
export async function openBrowser() {
  const exe = findBrowser();
  if (!exe) throw new Error("no Chrome / Edge found: set BROWSER_PATH");
  let files = {};
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const body = files[path === "/" ? "/index.html" : path];
    if (body == null) { res.writeHead(404, { "content-type": "text/plain" }); return res.end("not found"); }
    res.writeHead(200, { "content-type": TYPES[extname(path)] ?? "text/plain", "cache-control": "no-store" });
    res.end(body);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const port = 9300 + Math.floor(Math.random() * 600);
  const profile = mkdtempSync(join(tmpdir(), "march-eval-"));
  const proc = spawn(exe, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--no-first-run",
    "--disable-extensions", "--disable-background-networking", ...(process.env.CI ? ["--no-sandbox"] : []), "about:blank"], { stdio: "ignore" });
  let target;
  for (let i = 0; i < 100 && !target; i++) {
    try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === "page"); } catch { /* not up yet */ }
    if (!target) await sleep(150);
  }
  if (!target) { proc.kill(); server.close(); throw new Error(`the browser did not start (${exe})`); }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const wait = new Map();
  const listeners = new Set();
  const errors = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); return; }
    if (d.method === "Runtime.exceptionThrown") {
      const x = d.params.exceptionDetails;
      errors.push(String(x?.exception?.description ?? x?.text ?? "exception").split("\n")[0].slice(0, 300));
    } else if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") {
      errors.push(d.params.args.map((a) => a.value ?? a.description ?? "").join(" ").split("\n")[0].slice(0, 300));
    } else if (d.method === "Page.javascriptDialogOpening") send("Page.handleJavaScriptDialog", { accept: true });
    for (const l of listeners) l(d);
  };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await send("Page.enable");
  await send("Runtime.enable");

  /** Evaluates in the page: { value } or { error } (a thrown error's message, or a timeout). */
  const ev = async (expression, ms = 15000) => {
    let timer;
    const late = new Promise((r) => { timer = setTimeout(() => r({ error: `timed out after ${ms} ms` }), ms); });
    const run = send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }).then((d) => {
      const r = d.result;
      if (d.error) return { error: d.error.message };
      if (r?.exceptionDetails) return { error: String(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text).split("\n")[0] };
      return { value: r?.result?.value };
    });
    const out = await Promise.race([run, late]);
    clearTimeout(timer);
    return out;
  };

  /** Loads `path` fresh (a new document) and waits for its load event (at most `ms`). */
  const open = async (path, ms = 10000) => {
    errors.length = 0;
    const loaded = new Promise((r) => {
      const t = setTimeout(() => { listeners.delete(l); r(false); }, ms);
      const l = (d) => { if (d.method === "Page.loadEventFired") { clearTimeout(t); listeners.delete(l); r(true); } };
      listeners.add(l);
    });
    await send("Page.navigate", { url: `${base}${path}?r=${Date.now()}` });
    return loaded;
  };

  const close = async () => {
    try { ws.close(); } catch { /* closed */ }
    proc.kill();
    server.close();
    await sleep(300);
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* the browser may still hold it */ }
  };
  return { site: { set: (f) => { files = f; } }, page: { open, ev, errors }, base, close, exe };
}
