// After `march build` (and mergeEntry): fold very small shared chunks into a bigger chunk that is always loaded
// wherever the small one is needed, so a page needs fewer requests and the build has fewer files.
//
// esbuild splits shared code by "which entry points reach this file"; with many pages and lazy parts that leaves dozens
// of 100–2000 byte chunks. A small chunk T is folded into a chunk B only when it is safe and free:
//   - every entry that loads T also loads B (reach(B) ⊇ reach(T))      → nobody gets an extra request
//   - everything T imports is already loaded with B (deps(T) ⊆ closure(B)) → no new downloads
//   - no module that imports T is inside B's static closure              → no new import cycle (evaluation order kept)
//   - T has no CSS loader (component CSS keeps following its own chunk)
// Entry stubs (`export { x as a } from "../main.js"`, left by mergeEntry) are removed: their importers import from the
// entry directly. The extra bytes a fold costs (pages that load B but did not need T) are kept small by choosing the B
// with the fewest such pages. Names are fixed afterwards by rehashOutputs.
import { readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";

// The packer reads and rewrites the same output files many times (every fold retargets the folded chunk's importers):
// their texts are kept in memory for one packChunks() run, and every write goes to disk too (esbuild reads them back).
// On Windows each read was a file open, and reading dominated the packer's time.
const files = new Map();
const fkey = (abs) => { const r = resolve(abs); return process.platform === "win32" ? r.toLowerCase() : r; };
const readText = (abs) => { const k = fkey(abs); let t = files.get(k); if (t === undefined) { t = readFileSync(abs, "utf8"); files.set(k, t); } return t; };
const writeText = (abs, t) => { files.set(fkey(abs), t); writeFileSync(abs, t); };
const removeFile = (abs) => { files.delete(fkey(abs)); rmSync(abs, { force: true }); };
const isFile = (abs) => files.has(fkey(abs)) || existsSync(abs);

/** Remove the CSS loader of `css` (css-split.js form, plain or minified) from a chunk's code; null when not found. */
function stripCssLoader(code, css) {
  const re = new RegExp(String.raw`await new Promise\(\(?\w+\)?=>\{if\(typeof document[^{}]*?new URL\("\./${esc(css)}(?:\?v=\w+)?",import\.meta\.url\)\.href;[\s\S]*?document\.head\.appendChild\(\w+\)\}\);?\n?`);
  return re.test(code) ? code.replace(re, "") : null;
}
import { dirname, relative, resolve } from "node:path";
import { posix } from "./fs-util.js";

const rel = (fromFile, toFile) => { const r = posix(relative(dirname(fromFile), toFile)); return r.startsWith(".") ? r : `./${r}`; };
const base = (k) => k.split("/").pop();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** `a as b, c` → [["a","b"],["c","c"]] (import/export clause of minified esbuild output). */
const clause = (s) => s.split(",").map((x) => x.trim()).filter(Boolean).map((x) => { const m = /^([\w$]+)(?:\s+as\s+([\w$]+))?$/.exec(x); return m ? [m[1], m[2] ?? m[1]] : null; });

/**
 * Point every import of `fromKey` in `file` at `toKey`, renaming the imported names through `names` (old export → new
 * export). Returns false (and changes nothing) when a reference has a form it cannot rewrite.
 */
function retarget(cwd, file, fromKey, toKey, names) {
  const abs = resolve(cwd, file);
  let text = readText(abs);
  const spec = `["'](?:\\.{1,2}/)(?:[^"']*/)?${esc(base(fromKey))}["']`;
  const to = JSON.stringify(rel(abs, resolve(cwd, toKey)));
  let ok = true;
  const map = (list, exp) => list.map((p) => { if (!p || !names.has(p[0])) { ok = false; return ""; } const n = names.get(p[0]); return exp ? `${n} as ${p[1]}` : `${n} as ${p[1]}`; }).join(",");
  text = text.replace(new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*${spec}`, "g"), (_m, c) => `import{${map(clause(c), false)}}from${to}`);
  text = text.replace(new RegExp(`export\\s*\\{([^}]*)\\}\\s*from\\s*${spec}`, "g"), (_m, c) => `export{${map(clause(c), true)}}from${to}`);
  text = text.replace(new RegExp(`import\\s*${spec}`, "g"), () => `import${to}`);
  if (!ok || new RegExp(esc(base(fromKey))).test(text)) return false;
  writeText(abs, text);
  return true;
}

/** A chunk's stable name: its entry point, else the first source it holds (paths with /), else the output name. */
const stableKey = (outs, k) => {
  const o = outs[k];
  if (o?.entryPoint) return o.entryPoint.split("\\").join("/");
  const ins = Object.keys(o?.inputs ?? {}).map((x) => x.split("\\").join("/")).sort();
  return ins[0] ?? k;
};
/** Two chunks in the order of their sources (the output name only when they hold the same first source). */
const cmpKey = (outs, a, b) => { const x = stableKey(outs, a), y = stableKey(outs, b); return x < y ? -1 : x > y ? 1 : a < b ? -1 : a > b ? 1 : 0; };

function graph(outs) {
  // in the order of the sources each chunk holds, not of the output names: those carry content hashes, which differ
  // between machines (absolute paths) and with any change in a chunk, and every greedy step below takes the first of
  // equal choices; by name, the same app packed differently on CI and locally, and a one-line change regrouped pages
  const js = Object.keys(outs).filter((k) => k.endsWith(".js")).sort((a, b) => cmpKey(outs, a, b));
  const imports = new Map(js.map((k) => [k, (outs[k].imports ?? []).filter((im) => im.kind === "import-statement" && outs[im.path]).map((im) => im.path)]));
  const importers = new Map(js.map((k) => [k, []]));
  for (const [k, list] of imports) for (const d of list) importers.get(d)?.push(k);
  const memo = new Map();
  const closure = (k) => {
    let c = memo.get(k);
    if (c) return c;
    c = new Set([k]);
    const st = [k];
    while (st.length) for (const d of imports.get(st.pop()) ?? []) if (!c.has(d)) { c.add(d); st.push(d); }
    memo.set(k, c);
    return c;
  };
  const entries = js.filter((k) => outs[k].entryPoint);
  const reach = new Map(js.map((k) => [k, new Set()]));
  for (const e of entries) for (const k of closure(e)) reach.get(k)?.add(e);
  return { js, imports, importers, closure, reach, outs };
}

/**
 * @param {import("esbuild").Metafile} meta
 * `budgetOf(outputKey)` (from march.config.js › budget): `{ boot: true }` for a start-up piece, else `{ limit }` in gzip
 * bytes (route or lazy part). A fold that is not free never pushes a route or part past its limit.
 * @param {{ cwd: string, entryKey: string, esbuild: typeof import("esbuild"), minify?: boolean, minSize?: number, budgetOf?: (k: string) => { boot?: boolean, limit?: number } | undefined }} o
 * @returns {Promise<{ stubs: number, folded: number, cssMoved: number }>}
 */
// MARCH_DEBUG_PACK=<part of an input path>: for a small chunk holding that input that found no host, print why each
// candidate host was refused (the last pass is the one that counts)
const DEBUG = process.env.MARCH_DEBUG_PACK;
function explain(g, t, users, fits, bootFits) {
  const ct = g.closure(t), why = new Map();
  for (const b of g.js) {
    if (b === t) continue;
    const cb = g.closure(b);
    const r = cb.has(t) && !users.includes(b) ? "B reaches T"
      : [...ct].some((x) => x !== t && x !== b && g.closure(x).has(b)) ? "T reaches B"
      : users.some((u) => u !== b && cb.has(u)) ? "a user of T is in B's closure"
      : !bootFits(b, t) ? `start-up budget (${bootFits.last})` : !fits(b) ? "route / part budget" : "entry point or not cheaper";
    why.set(r, [...(why.get(r) ?? []), b.split("/").pop()]);
  }
  console.log(`[pack] ${t.split("/").pop()} (${g.reach.get(t).size} entries) stays small:`);
  for (const [r, list] of why) console.log(`  ${r}: ${list.length} — ${list.slice(0, 6).join(", ")}`);
}

export async function packChunks(meta, { cwd, entryKey, esbuild, minify = true, minSize = 2048, budgetOf, fallback = true, strategy = 0, forceSize = FORCE_SIZE }) {
  files.clear(); // a new build wrote new outputs
  const outs = meta.outputs;
  // gzip size of each output on disk; a fold rewrites only its host, the folded chunk and their importers, so only those
  // are dropped (`stale`): clearing the whole cache made every round re-read and re-gzip every file (~90% of the packer's
  // time on a 1000-file build)
  const gzCache = new Map();
  const stale = (keys) => { for (const k of keys) gzCache.delete(k); };
  const gz = (k) => { if (!gzCache.has(k)) { const f = resolve(cwd, k); gzCache.set(k, isFile(f) ? gzipSync(readText(f)).length : 0); } return gzCache.get(k); };
  const text = (k) => readText(resolve(cwd, k));
  let stubs = 0, folded = 0;

  // 1. entry stubs: importers take the bindings from the entry itself
  for (const k of Object.keys(outs)) {
    if (!k.endsWith(".js") || outs[k].entryPoint || k === entryKey) continue;
    const m = /^export\s*\{([^}]*)\}\s*from\s*["']([^"']+)["'];?\s*$/.exec(text(k).trim());
    if (!m || posix(resolve(dirname(resolve(cwd, k)), m[2])) !== posix(resolve(cwd, entryKey))) continue;
    const names = new Map(clause(m[1]).filter(Boolean).map(([src, as]) => [as, src]));
    const { importers } = graph(outs);
    const users = importers.get(k) ?? [];
    const before = new Map(users.map((u) => [u, text(u)]));
    if (!users.every((u) => retarget(cwd, u, k, entryKey, names))) { for (const [u, t] of before) writeText(resolve(cwd, u), t); continue; }
    for (const u of users) outs[u].imports = dedupe((outs[u].imports ?? []).map((im) => (im.path === k ? { ...im, path: entryKey } : im)));
    removeFile(resolve(cwd, k));
    delete outs[k];
    stubs++;
  }

  // 2. small shared chunks fold into a chunk that is always loaded with them (free hosts only: nobody downloads more)
  // 2b. what is still small goes into shared "common" chunks (below), before any paid fold: the budget room of routes
  // and parts is spent on leftovers first, not on cheapest-partner folds that would leave no room for the last ones
  // 2c. last step: every shared chunk still under the floor (a lone leftover, a common group that stayed small) joins
  // the host that costs the fewest extra bytes and keeps every route / part within its budget — another common group,
  // a shared chunk or a new group. Greedy folds depend on their order (an early fold can spend the room the last leftover
  // needed): `strategy` picks the order (STRATEGIES); march build tries the next one on the final plan while small chunks
  // are left, and fails when none leaves zero.
  const { commonFirst, order, entryHost = false } = STRATEGIES[strategy] ?? STRATEGIES[0];
  let common = 0;
  if (commonFirst) {
    await foldSmall(false, order);
    common = await commonChunks();
    if (fallback) await foldSmall(true, order);
  } else {
    await foldSmall(fallback, order);
    common = await commonChunks();
  }
  // 2d. forced step (fallback builds only): a host is still found for what is left. "grow" — a route / part already over
  // its budget may grow (it fails the budget either way; a file of its own would only add a request and a file), but no
  // route / part within its budget is pushed past it; "free" — a chunk under `forceSize` (2 KB) is never a file of its
  // own: any cycle-safe host outside start-up, budgets aside. Without this, a few lazy parts far over their budget (every
  // fold that reaches them is refused) leave hundreds of 100-byte files: the host's file limit fails the build instead.
  if (fallback) {
    await foldSmall(true, order, "grow");
    if (forceSize > 0) await foldSmall(true, order, "free");
  }

  async function foldSmall(fallback, order = 0, force = null) {
  const skip = new Set();
  // in a forced step a route / lazy part may host code it imports itself (as with the entryHost strategies)
  const hostEntries = entryHost || !!force;
  for (let round = 0; round < 5000; round++) {
    const g = graph(outs);
    // a heavy chunk only one small lazy module imports (code esbuild split out because tree-shaken barrels also reach
    // it) is that module's own code: it joins it, so the lazy module is judged by its real size and is never inlined into
    // its parent (a 3 KB demo entry over 30 KB of editor code). Small ones keep the usual folding below.
    const own = (k) => { const u = g.importers.get(k) ?? []; return (outs[k].bytes ?? 0) >= minSize && u.length === 1 && !!outs[u[0]].entryPoint && u[0] !== entryKey && (outs[u[0]].bytes ?? 0) < minSize ? u[0] : null; };
    const small = g.js.filter((k) => !outs[k].entryPoint && k !== entryKey && !skip.has(k) && ((outs[k].bytes ?? 0) < (force === "free" ? Math.min(forceSize, minSize) : minSize) || (!force && own(k))))
      // a lazy module's own code first (once something else joined it, it may no longer count as small); then widely
      // shared code (it competes for the start-up budget with narrow code), then the smallest; the name breaks ties so
      // the same input always folds the same way
      .sort((a, b) => (own(a) ? 0 : 1) - (own(b) ? 0 : 1) || ORDERS[order](g, a, b) || cmpKey(outs, a, b));
    let done = false;
    // start-up pieces (budget.boot) and what they reach: a fold into one of them adds T to start-up for everyone
    const bootEntries = g.js.filter((e) => outs[e].entryPoint && budgetOf?.(e)?.boot);
    const bootReach = new Set(bootEntries.flatMap((e) => [...g.closure(e)]));
    const entryReach = g.closure(entryKey);
    // once T and B are one file, start-up loading either one loads both closures
    const bootAfter = (b, t) => { let n = 0; for (const x of new Set([...bootReach, ...g.closure(t), ...g.closure(b)])) if (!entryReach.has(x)) n += gz(x); return n; };
    const bootFits = (b, t) => {
      const lim = budgetOf?.bootLimit;
      if (lim == null || bootReach.has(b) === bootReach.has(t)) return true;
      if (DEBUG) bootFits.last = `${bootAfter(b, t)} > ${lim}`;
      return bootAfter(b, t) <= lim;
    };
    // what start-up already downloaded (the entry, the boot pieces) is not part of a route's or part's cost
    const have = new Set([...entryReach, ...bootReach]);
    // what a route / part downloads beyond start-up now (before this fold): "grow" lets one already over its limit grow
    const loadMemo = new Map();
    const loadOf = (e) => { if (!loadMemo.has(e)) { let n = 0; for (const x of g.closure(e)) if (!have.has(x)) n += gz(x); loadMemo.set(e, n); } return loadMemo.get(e); };
    for (const t of small) {
      const rt = g.reach.get(t), deps = [...g.closure(t)].filter((d) => d !== t), users = g.importers.get(t) ?? [];
      let best = own(t), cost = best ? 0 : Infinity;
      // after T and B become one file, everyone loading either loads both closures: none may go past its budget
      const fits = (b) => {
        if (!budgetOf) return true;
        if (force === "free") return bootFits(b, t);
        const both = new Set([...g.closure(b), ...g.closure(t)]);
        // into a start-up piece: start-up as a whole (beyond the entry) stays within its own budget
        if (!bootFits(b, t)) return false;
        // only who loads one side and not the other downloads more; who loads both is unchanged (even when over budget)
        const rb = g.reach.get(b);
        for (const e of new Set([...[...rt].filter((x) => !rb.has(x)), ...[...rb].filter((x) => !rt.has(x))])) {
          const lim = budgetOf(e)?.limit;
          if (lim == null) continue;
          let n = 0;
          for (const x of new Set([...g.closure(e), ...both])) if (!have.has(x)) n += gz(x);
          if (n > lim && !(force === "grow" && loadOf(e) > lim)) return false;
        }
        return true;
      };
      for (const b of best ? [] : g.js) {
        if (b === t || b === entryKey) continue;
        const rb = g.reach.get(b), cb = g.closure(b);
        if (cb.has(t) && !users.includes(b)) continue; // B reaches T through another module: that one would cycle
        if (![...rt].every((e) => rb.has(e)) || !deps.every((d) => cb.has(d)) || users.some((u) => u !== b && cb.has(u))) continue;
        // free for T's users only: B's other users (and start-up, when B is a start-up chunk) now download T too
        if (rb.size > rt.size ? !fits(b) : !bootFits(b, t)) continue;
        const c = (rb.size - rt.size) * 1e6 + (outs[b].bytes ?? 0);
        if (c < cost) { cost = c; best = b; }
      }
      // no free host: the chunk (often another small one) that costs the fewest extra bytes: pages that load B now
      // also get T, pages that load T now also get B. Never the entry; never a merge that would close an import cycle.
      // fallback: false — no cheapest partner; what has no free host goes to the shared "common" chunk (2b)
      if (!best && fallback) {
        const bytes = (k) => outs[k].bytes ?? 0;
        for (const b of g.js) {
          if (b === t || b === entryKey) continue;
          // a route / lazy part is a host only for code it imports itself (its other users then load it statically: their
          // budgets decide), never a start-up piece, never one with a stylesheet (its rules would apply on other pages)
          if (outs[b].entryPoint && (!hostEntries || !users.includes(b) || budgetOf?.(b)?.boot || outs[b].cssBundle)) continue;
          const rb = g.reach.get(b), cb = g.closure(b), ct = g.closure(t);
          if (cb.has(t) && !users.includes(b)) continue; // B → X → T
          if ([...ct].some((x) => x !== t && x !== b && g.closure(x).has(b))) continue; // T → X → B
          if (users.some((u) => u !== b && cb.has(u))) continue;
          // what each side newly downloads is the other's whole static closure, not just its own file: a small chunk with
          // heavy imports must not ride along with a start-up chunk
          const extra = (from, got) => [...from].reduce((s, x) => s + (got.has(x) ? 0 : bytes(x)), 0);
          const c = [...rt].filter((e) => !rb.has(e)).length * extra(cb, ct) + [...rb].filter((e) => !rt.has(e)).length * extra(ct, cb);
          if (c < cost && fits(b)) { cost = c; best = b; }
        }
      }
      if (!best && DEBUG && Object.keys(outs[t].inputs ?? {}).some((i) => i.includes(DEBUG))) explain(g, t, users, fits, bootFits);
      if (!best || !(await fold(t, best, users))) { skip.add(t); continue; }
      folded++; done = true; stale([t, best, ...users]); break;
    }
    if (!done) break;
  }
  }

  // 3. a small CSS file joins the CSS of a chunk that is always loaded with its own (else main.css): its loader goes
  let cssMoved = 0;
  {
    const g = graph(outs);
    const cssOf = (k) => outs[k]?.cssBundle;
    const size = (c) => (isFile(resolve(cwd, c)) ? Buffer.byteLength(readText(resolve(cwd, c))) : Infinity);
    for (const x of g.js) {
      const c = cssOf(x);
      if (!c || x === entryKey || size(c) >= minSize) continue;
      const rx = g.reach.get(x);
      let host = null, cost = Infinity;
      for (const y of g.js) {
        if (y === x || y === entryKey || !cssOf(y)) continue;
        const ry = g.reach.get(y);
        if (![...rx].every((e) => ry.has(e))) continue;
        const k = ry.size - rx.size;
        if (k < cost) { cost = k; host = y; }
      }
      host ??= cssOf(entryKey) ? entryKey : null;
      if (!host) continue;
      const stripped = stripCssLoader(text(x), base(c));
      if (stripped == null) continue;
      const hc = cssOf(host), css = readText(resolve(cwd, c)), hcss = readText(resolve(cwd, hc));
      // X before its importer (it loads first); otherwise after the host's own rules
      const first = g.closure(host).has(x);
      writeText(resolve(cwd, hc), first ? `${css}
${hcss}` : `${hcss}
${css}`);
      writeText(resolve(cwd, x), stripped);
      outs[x].bytes = Buffer.byteLength(stripped);
      removeFile(resolve(cwd, c));
      outs[hc] = { ...outs[hc], bytes: Buffer.byteLength(readText(resolve(cwd, hc))), inputs: { ...(outs[hc]?.inputs ?? {}), ...(outs[c]?.inputs ?? {}) } };
      delete outs[c];
      delete outs[x].cssBundle;
      cssMoved++;
    }
  }
  // 4. CSS the entry loads at run time joins main.css (after its rules: the same order, and no wait in main.js)
  let code = outs[entryKey] ? text(entryKey) : "";
  // an entry without CSS of its own: the first CSS it loads becomes its stylesheet (a link in index.html)
  if (outs[entryKey] && !outs[entryKey].cssBundle) {
    const m = /new URL\("\.\/([^"?]+\.css)(?:\?v=\w+)?",import\.meta\.url\)/.exec(code);
    const file = m && posix(relative(cwd, resolve(dirname(resolve(cwd, entryKey)), m[1])));
    const stripped = m && stripCssLoader(code, m[1]);
    if (file && stripped != null && outs[file]) { code = stripped; outs[entryKey].cssBundle = file; writeText(resolve(cwd, entryKey), code); outs[entryKey].bytes = Buffer.byteLength(code); cssMoved++; }
  }
  const mainCss = outs[entryKey]?.cssBundle;
  if (mainCss && isFile(resolve(cwd, mainCss))) {
    for (const m of [...code.matchAll(/new URL\("\.\/([^"?]+\.css)(?:\?v=\w+)?",import\.meta\.url\)/g)]) {
      const file = posix(relative(cwd, resolve(dirname(resolve(cwd, entryKey)), m[1])));
      const key = Object.keys(outs).find((k) => posix(k) === file);
      const stripped = stripCssLoader(code, m[1]);
      if (!key || stripped == null || !isFile(resolve(cwd, key))) continue;
      const css = readText(resolve(cwd, key));
      fs_append(resolve(cwd, mainCss), css);
      code = stripped;
      removeFile(resolve(cwd, key));
      outs[mainCss] = { ...outs[mainCss], bytes: Buffer.byteLength(readText(resolve(cwd, mainCss))), inputs: { ...(outs[mainCss]?.inputs ?? {}), ...(outs[key]?.inputs ?? {}) } };
      delete outs[key];
      cssMoved++;
    }
    writeText(resolve(cwd, entryKey), code);
    outs[entryKey].bytes = Buffer.byteLength(code);
  }
  return { stubs, folded, cssMoved, common };

  // 2b. small code with no free host (start-up is at its limit, every other host would push a route or part past its
  // budget) goes into shared "common" chunks outside start-up (more than one when one would pass the part budget, split
  // by who uses it). Routes import them statically; the router prefetches them when idle after start-up (manifest key
  // "march:common", never with Save-Data). Their size is a row of its own in the report: counted honestly.
  async function commonChunks() {
    const g = graph(outs);
    const bootEntries = g.js.filter((e) => outs[e].entryPoint && budgetOf?.(e)?.boot);
    const bootReach = new Set(bootEntries.flatMap((e) => [...g.closure(e)]));
    const have = new Set([...g.closure(entryKey), ...bootReach]);
    let cand = g.js.filter((k) => !outs[k].entryPoint && k !== entryKey && !have.has(k) && (outs[k].bytes ?? 0) < minSize);
    const DBG = process.env.MARCH_DEBUG_COMMON;
    if (DBG) console.log("[common] small outside start-up:", cand.map((k) => `${base(k)} ${outs[k].bytes} r${g.reach.get(k).size}`).join(", "), "| small in start-up:", g.js.filter((k) => !outs[k].entryPoint && have.has(k) && k !== entryKey && (outs[k].bytes ?? 0) < minSize).map(base).join(","));
    // no import cycle through the common chunk: nothing outside it may lie between two of its members
    for (let changed = true; changed;) {
      const inC = new Set(cand);
      const bad = new Set(cand.filter((t) => [...g.closure(t)].some((x) => !inC.has(x) && [...g.closure(x)].some((y) => y !== x && inC.has(y)))));
      changed = bad.size > 0;
      cand = cand.filter((t) => !bad.has(t));
    }
    if (DBG) console.log("[common] after cycle check:", cand.map(base).join(", "));
    if (!cand.length) return 0;
    const partLimit = budgetOf?.partLimit ?? 25 * 1024;
    // members with the same users stay together when the chunk has to split
    const sig = (k) => [...g.reach.get(k)].sort().join("|");
    cand.sort((a, b) => g.reach.get(b).size - g.reach.get(a).size || sig(a).localeCompare(sig(b)) || (a < b ? -1 : 1));
    // every route / part that loads a member of a group now loads the whole group (and its imports), and every other
    // group it touches: none may pass its budget
    const groups = [];
    // only who loads a member of the changed group can change: every other user was checked when its groups were made
    const fitsAll = (gs, changed) => {
      if (!budgetOf) return true;
      const users = new Set(changed.flatMap((t) => [...g.reach.get(t)]));
      for (const e of users) {
        const lim = budgetOf(e)?.limit;
        if (lim == null) continue;
        const ce = g.closure(e), got = new Set(ce);
        for (const grp of gs) if (grp.some((t) => ce.has(t))) for (const t of grp) for (const x of g.closure(t)) got.add(x);
        let n = 0;
        for (const x of got) if (!have.has(x)) n += gz(x);
        if (n > lim) { if (process.env.MARCH_DEBUG_COMMON) console.log(`[common] ${outs[e].entryPoint} would be ${n} > ${lim}`); return false; }
      }
      return true;
    };
    // a group's size is what its report row counts: the members and everything they import that start-up does not
    // already hold (a group of small members can import a big shared chunk; counting the members alone let it pass)
    const rowSize = (grp) => { const got = new Set(); for (const t of grp) for (const x of g.closure(t)) if (!have.has(x)) got.add(x); let n = 0; for (const x of got) n += gz(x); return n; };
    for (const t of cand) {
      const i = groups.findIndex((x) => rowSize([...x, t]) <= partLimit && fitsAll(groups.map((y) => (y === x ? [...y, t] : y)), [...x, t]));
      if (i >= 0) groups[i].push(t); else groups.push([t]);
    }
    if (DBG) console.log("[common] groups:", groups.map((x) => x.map(base).join("+")).join(" | "));
    let made = 0;
    for (const grp of groups) if (grp.length > 1 && (await mergeGroup(grp, made))) made++;
    return made;
  }

  /** One file from several small chunks: their importers import from it instead. */
  async function mergeGroup(grp, n) {
    const key = `${dirname(grp[0])}/common-${n.toString(36).toUpperCase().padStart(8, "A")}.js`; // unique: one per group
    const cAbs = resolve(cwd, key);
    const inside = new Set(grp.map((t) => resolve(cwd, t)));
    const aliases = new Map();
    const lines = grp.map((t, j) => {
      const exp = outs[t].exports ?? [];
      const alias = new Map(exp.map((e, i) => [e, `__cm${n.toString(36)}_${j.toString(36)}_${i.toString(36)}`]));
      aliases.set(t, alias);
      const spec = JSON.stringify(rel(cAbs, resolve(cwd, t)));
      return exp.length ? `export { ${[...alias].map(([e, a]) => `${e} as ${a}`).join(", ")} } from ${spec};` : `import ${spec};`;
    });
    let res;
    try {
      res = await esbuild.build({
        stdin: { contents: lines.join("\n"), resolveDir: dirname(cAbs), sourcefile: "march-common.js", loader: "js" },
        bundle: true, format: "esm", write: false, minify, legalComments: "none", target: "es2022", logLevel: "silent", charset: "utf8",
        plugins: [{ name: "march-common", setup(x) {
          x.onResolve({ filter: /.*/ }, (a) => {
            if (a.kind === "entry-point" || !a.importer) return undefined;
            // a URL (march.config.js › cdn: March's modules on the CDN) stays as written
            if (/^[a-z][a-z0-9+.-]*:\/\//i.test(a.path)) return { path: a.path, external: true };
            const abs = resolve(a.resolveDir || dirname(a.importer), a.path);
            return inside.has(abs) ? { path: abs } : { path: rel(cAbs, abs), external: true };
          });
          x.onLoad({ filter: /\.js$/ }, (a) => ({ contents: readText(a.path).replace(/new URL\("(\.\/[^"]+\.css)",import\.meta\.url\)/g, (_m, css) => `new URL(${JSON.stringify(rel(cAbs, resolve(dirname(a.path), css)))},import.meta.url)`), loader: "js", resolveDir: dirname(a.path) }));
        } }],
      });
    } catch { return false; }
    const g = graph(outs);
    const users = [...new Set(grp.flatMap((t) => g.importers.get(t) ?? []))].filter((u) => !grp.includes(u));
    const before = new Map(users.map((u) => [u, text(u)]));
    for (const t of grp) {
      const us = (g.importers.get(t) ?? []).filter((u) => !grp.includes(u));
      if (!us.every((u) => retarget(cwd, u, t, key, aliases.get(t)))) { for (const [u, x] of before) writeText(resolve(cwd, u), x); return false; }
    }
    let code = res.outputFiles[0].text;
    let css = grp.map((t) => outs[t].cssBundle).filter(Boolean);
    // one stylesheet per common chunk: the members' CSS joins the first one in load order (one loader, no small CSS files)
    if (css.length > 1) {
      const keep = [css[0]];
      let joined = readText(resolve(cwd, css[0]));
      for (const c of css.slice(1)) {
        const stripped = stripCssLoader(code, base(c));
        if (stripped == null || !isFile(resolve(cwd, c))) { keep.push(c); continue; }
        code = stripped;
        joined += `
${readText(resolve(cwd, c))}`;
        outs[css[0]] = { ...outs[css[0]], inputs: { ...(outs[css[0]]?.inputs ?? {}), ...(outs[c]?.inputs ?? {}) } };
        removeFile(resolve(cwd, c));
        delete outs[c];
      }
      writeText(resolve(cwd, css[0]), joined);
      outs[css[0]].bytes = Buffer.byteLength(joined);
      css = keep;
    }
    writeText(cAbs, code);
    outs[key] = {
      bytes: Buffer.byteLength(code), common: true, entryPoint: undefined,
      imports: dedupe(grp.flatMap((t) => outs[t].imports ?? []).filter((im) => !grp.includes(im.path))),
      exports: grp.flatMap((t) => [...aliases.get(t).values()]),
      inputs: Object.assign({}, ...grp.map((t) => outs[t].inputs ?? {})),
      ...(css.length ? { cssBundle: css[0], cssBundles: css } : {}),
    };
    for (const u of users) outs[u].imports = dedupe((outs[u].imports ?? []).map((im) => (grp.includes(im.path) ? { ...im, path: key } : im)));
    for (const t of grp) { removeFile(resolve(cwd, t)); delete outs[t]; }
    stale([key, ...grp, ...users]);
    return true;
  }

  /**
   * T's CSS moves in front of B's (T loads first): one file, one loader. Returns an undo (the fold may still fail), or
   * null when there is nothing to merge or a loader cannot be found.
   */
  function mergeCss(t, b) {
    const tc = outs[t].cssBundle, bc = outs[b].cssBundle;
    if (!tc || !bc) return null;
    const tText = text(t), stripped = stripCssLoader(tText, base(tc));
    if (stripped == null || !isFile(resolve(cwd, tc)) || !isFile(resolve(cwd, bc))) return null;
    const tCss = readText(resolve(cwd, tc)), bCss = readText(resolve(cwd, bc));
    const saved = { tc: outs[tc], bc: outs[bc] };
    writeText(resolve(cwd, bc), `${tCss}
${bCss}`);
    writeText(resolve(cwd, t), stripped);
    removeFile(resolve(cwd, tc));
    outs[bc] = { ...outs[bc], bytes: Buffer.byteLength(`${tCss}
${bCss}`), inputs: { ...(outs[bc]?.inputs ?? {}), ...(outs[tc]?.inputs ?? {}) } };
    delete outs[tc];
    delete outs[t].cssBundle;
    return () => {
      writeText(resolve(cwd, bc), bCss); writeText(resolve(cwd, tc), tCss); writeText(resolve(cwd, t), tText);
      outs[bc] = saved.bc; outs[tc] = saved.tc; outs[t].cssBundle = tc;
    };
  }

  async function fold(t, b, users) {
    const bAbs = resolve(cwd, b), tAbs = resolve(cwd, t);
    const undoCss = mergeCss(t, b);
    const fail = () => { undoCss?.(); return false; };
    const bExp = outs[b].exports ?? [], tExp = outs[t].exports ?? [];
    const alias = new Map(tExp.map((e, i) => [e, `__pk${(folded * 97 + i).toString(36)}`]));
    const lines = [bExp.length ? `export { ${bExp.map((e) => (e === "default" ? "default" : e)).join(", ")} } from ${JSON.stringify(rel(bAbs, bAbs))};` : `import ${JSON.stringify(rel(bAbs, bAbs))};`,
      tExp.length ? `export { ${[...alias].map(([e, a]) => `${e} as ${a}`).join(", ")} } from ${JSON.stringify(rel(bAbs, tAbs))};` : `import ${JSON.stringify(rel(bAbs, tAbs))};`];
    const inside = new Set([bAbs, tAbs]);
    let res;
    try {
      res = await esbuild.build({
        stdin: { contents: lines.join("\n"), resolveDir: dirname(bAbs), sourcefile: "march-pack.js", loader: "js" },
        bundle: true, format: "esm", write: false, minify, legalComments: "none", target: "es2022", logLevel: "silent", charset: "utf8",
        plugins: [{ name: "march-pack", setup(x) {
          x.onResolve({ filter: /.*/ }, (a) => {
            if (a.kind === "entry-point" || !a.importer) return undefined;
            // a URL (march.config.js › cdn: March's modules on the CDN) stays as written
            if (/^[a-z][a-z0-9+.-]*:\/\//i.test(a.path)) return { path: a.path, external: true };
            const abs = resolve(a.resolveDir || dirname(a.importer), a.path);
            return inside.has(abs) ? { path: abs } : { path: rel(bAbs, abs), external: true };
          });
          x.onLoad({ filter: /\.js$/ }, (a) => ({ contents: readText(a.path).replace(/new URL\("(\.\/[^"]+\.css)",import\.meta\.url\)/g, (_m, css) => `new URL(${JSON.stringify(rel(bAbs, resolve(dirname(a.path), css)))},import.meta.url)`), loader: "js", resolveDir: dirname(a.path) }));
        } }],
      });
    } catch { return fail(); }
    // importers of T (other than B) now import the same bindings from B
    const others = users.filter((u) => u !== b);
    const before = new Map(others.map((u) => [u, text(u)]));
    if (!others.every((u) => retarget(cwd, u, t, b, alias))) { for (const [u, x] of before) writeText(resolve(cwd, u), x); return fail(); }
    writeText(bAbs, res.outputFiles[0].text);
    removeFile(tAbs);
    for (const u of others) outs[u].imports = dedupe((outs[u].imports ?? []).map((im) => (im.path === t ? { ...im, path: b } : im)));
    outs[b].imports = dedupe([...(outs[b].imports ?? []), ...(outs[t].imports ?? [])].filter((im) => im.path !== t && im.path !== b));
    outs[b].exports = [...bExp, ...alias.values()];
    outs[b].bytes = Buffer.byteLength(res.outputFiles[0].text);
    outs[b].inputs = { ...(outs[b].inputs ?? {}), ...(outs[t].inputs ?? {}) }; // size reports still see what was folded in
    if (outs[t].cssBundle && !outs[b].cssBundle) outs[b].cssBundle = outs[t].cssBundle; // B now runs T's CSS loader
    delete outs[t];
    return true;
  }
}

// packing strategies, the first is what every planning pass uses; the others run only on the final plan (march build)
// while small chunks are left. order: the order of the paid folds (2c) — widely shared code first (it competes for the
// start-up budget with narrow code), narrow code first, the largest first. entryHost: a route / lazy part may host small
// code it imports itself (its other users then load it statically; their budgets decide)
/** packChunks › forceSize default: a shared chunk under it is never a file of its own (march.config.js › chunks.forceSize). */
export const FORCE_SIZE = 2048;
const ORDERS = [
  (g, a, b) => g.reach.get(b).size - g.reach.get(a).size || (g.outs[a].bytes ?? 0) - (g.outs[b].bytes ?? 0),
  (g, a, b) => g.reach.get(a).size - g.reach.get(b).size || (g.outs[a].bytes ?? 0) - (g.outs[b].bytes ?? 0),
  (g, a, b) => (g.outs[b].bytes ?? 0) - (g.outs[a].bytes ?? 0) || g.reach.get(b).size - g.reach.get(a).size,
];
export const STRATEGIES = [
  { commonFirst: true, order: 0 }, { commonFirst: true, order: 0, entryHost: true },
  { commonFirst: false, order: 0 }, { commonFirst: false, order: 0, entryHost: true },
  { commonFirst: true, order: 1, entryHost: true }, { commonFirst: true, order: 2, entryHost: true },
];

function fs_append(file, css) { writeText(file, `${readText(file)}
${css}`); }
function dedupe(list) { const seen = new Set(); return list.filter((im) => { const k = `${im.kind}:${im.path}`; if (seen.has(k)) return false; seen.add(k); return true; }); }
