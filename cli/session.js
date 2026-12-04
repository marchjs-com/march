// Undoable agent sessions: `march session start` takes a snapshot of the project's text files; every file March's CLI
// writes afterwards (march fix, march edit, march migrate, march gen…) is a step, and `march session checkpoint` makes a
// step of whatever changed by other means (an agent's own edits). `march session undo` goes back one step, `undo --all`
// to the start; `march session diff` shows everything since the start. Data in .march/sessions/<id>/ (blobs by sha1).
//   march session start [name] | status | checkpoint [label] | undo [--all] [--force] | diff | end   (all take --json)
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync, rmSync, unlinkSync } from "node:fs";
import { join, dirname, relative, sep } from "node:path";
import { createHash } from "node:crypto";
import { unifiedDiff } from "./diff.js";

const DIR = ".march/sessions";
const SKIP = new Set(["node_modules", ".git", "dist", ".march", ".cache", "coverage"]);
const TEXT = /\.(tsx?|jsx?|mjs|cjs|css|html|json|md|svg|txt|ya?ml)$/i;
const sha = (s) => createHash("sha1").update(s).digest("hex");
const posix = (p) => p.split(sep).join("/");

function walk(root, d = root) {
  return readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    if (SKIP.has(e.name) || e.name.startsWith(".")) return [];
    const p = join(d, e.name);
    return e.isDirectory() ? walk(root, p) : TEXT.test(e.name) && statSync(p).size < 2_000_000 ? [posix(relative(root, p))] : [];
  });
}

const currentFile = (cwd) => join(cwd, DIR, "current");
function active(cwd) {
  if (!existsSync(currentFile(cwd))) return null;
  const id = readFileSync(currentFile(cwd), "utf8").trim();
  const f = join(cwd, DIR, id, "journal.json");
  return existsSync(f) ? { id, file: f, journal: JSON.parse(readFileSync(f, "utf8")) } : null;
}
const save = (cwd, s) => writeFileSync(s.file, `${JSON.stringify(s.journal, null, 1)}\n`);
function blob(cwd, id, text) {
  const h = sha(text), f = join(cwd, DIR, id, "blobs", h);
  if (!existsSync(f)) { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, text); }
  return h;
}
const readBlob = (cwd, id, h) => readFileSync(join(cwd, DIR, id, "blobs", h), "utf8");
const snapshot = (cwd, id) => Object.fromEntries(walk(cwd).map((f) => [f, blob(cwd, id, readFileSync(join(cwd, f), "utf8"))]));
/** The project's files as the session's last step left them. */
const lastState = (s) => s.journal.steps.reduce((st, x) => { const o = { ...st }; for (const c of x.files) if (c.after == null) delete o[c.file]; else o[c.file] = c.after; return o; }, { ...s.journal.start });

function sessionError(code, message) { const e = new Error(`${code}: ${message}`); e.code = code; return e; }

export function start(cwd, name = "") {
  if (active(cwd)) throw sessionError("M6010", `a session is already active (${active(cwd).id}); end it first: march session end`);
  const id = `${new Date().toISOString().replace(/[:.]/g, "-")}${name ? `-${name.replace(/[^\w-]/g, "")}` : ""}`;
  mkdirSync(join(cwd, DIR, id), { recursive: true });
  const journal = { id, name, started: new Date().toISOString(), start: snapshot(cwd, id), steps: [] };
  writeFileSync(join(cwd, DIR, id, "journal.json"), `${JSON.stringify(journal, null, 1)}\n`);
  writeFileSync(currentFile(cwd), id);
  return { id, files: Object.keys(journal.start).length };
}

// one process = one step (march fix writing three files is one undo)
let stepOfProcess = null;
/** Writes a file; inside an active session the change is recorded (as part of this command's step). */
export function writeTracked(cwd, file, text, label = "march") {
  const abs = join(cwd, file);
  const s = active(cwd);
  if (s) {
    const before = existsSync(abs) ? readFileSync(abs, "utf8") : null;
    let step = s.journal.steps.find((x) => x.n === stepOfProcess?.n && stepOfProcess?.id === s.id);
    if (!step) { step = { n: s.journal.steps.length + 1, label, at: new Date().toISOString(), files: [] }; s.journal.steps.push(step); stepOfProcess = { id: s.id, n: step.n }; }
    const known = step.files.find((c) => c.file === file);
    const after = blob(cwd, s.id, text);
    if (known) known.after = after; else step.files.push({ file, before: before == null ? null : blob(cwd, s.id, before), after });
    save(cwd, s);
  }
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, text);
}

/** A step of whatever changed since the last step (an agent's own edits). */
export function checkpoint(cwd, label = "checkpoint") {
  const s = active(cwd);
  if (!s) throw sessionError("M6011", "no active session: march session start");
  const was = lastState(s), now = snapshot(cwd, s.id);
  const files = [...new Set([...Object.keys(was), ...Object.keys(now)])].filter((f) => was[f] !== now[f]).map((f) => ({ file: f, before: was[f] ?? null, after: now[f] ?? null }));
  if (files.length) { s.journal.steps.push({ n: s.journal.steps.length + 1, label, at: new Date().toISOString(), files }); save(cwd, s); }
  return { step: files.length ? s.journal.steps.length : null, files: files.map((f) => f.file) };
}

export function status(cwd) {
  const s = active(cwd);
  if (!s) return { active: false };
  const now = snapshot(cwd, s.id), was = lastState(s);
  const unrecorded = [...new Set([...Object.keys(was), ...Object.keys(now)])].filter((f) => was[f] !== now[f]);
  return { active: true, id: s.id, name: s.journal.name, started: s.journal.started, steps: s.journal.steps.map((x) => ({ n: x.n, label: x.label, at: x.at, files: x.files.map((c) => c.file) })), unrecorded };
}

/** Undo the last step (or every step with all: back to the start). Refuses when a file changed after that step, unless force. */
export function undo(cwd, { all = false, force = false } = {}) {
  const s = active(cwd);
  if (!s) throw sessionError("M6011", "no active session: march session start");
  // edits not recorded yet are a step of their own first, so undo never loses them silently
  if (!force && status(cwd).unrecorded.length) checkpoint(cwd, "unrecorded edits");
  const s2 = active(cwd);
  const steps = all ? [...s2.journal.steps].reverse() : s2.journal.steps.slice(-1);
  if (!steps.length) return { undone: [], files: [] };
  const touched = new Set();
  for (const step of steps) for (const c of step.files) {
    const abs = join(cwd, c.file);
    const cur = existsSync(abs) ? sha(readFileSync(abs, "utf8")) : null;
    if (!force && !touched.has(c.file) && cur !== c.after) throw sessionError("M6012", `${c.file} changed after step ${step.n} (${step.label}); undo would lose that change. Run march session checkpoint first, or --force`);
    if (c.before == null) { if (existsSync(abs)) unlinkSync(abs); }
    else { mkdirSync(dirname(abs), { recursive: true }); writeFileSync(abs, readBlob(cwd, s2.id, c.before)); }
    touched.add(c.file);
  }
  s2.journal.steps = all ? [] : s2.journal.steps.slice(0, -1);
  save(cwd, s2);
  return { undone: steps.map((x) => ({ n: x.n, label: x.label })), files: [...touched] };
}

/** Everything changed since the session started, as a unified diff. */
export function diff(cwd) {
  const s = active(cwd);
  if (!s) throw sessionError("M6011", "no active session: march session start");
  const now = Object.fromEntries(walk(cwd).map((f) => [f, readFileSync(join(cwd, f), "utf8")]));
  const files = [...new Set([...Object.keys(s.journal.start), ...Object.keys(now)])].sort();
  return files.map((f) => unifiedDiff(f, s.journal.start[f] ? readBlob(cwd, s.id, s.journal.start[f]) : "", now[f] ?? "")).join("");
}

export function end(cwd, { discard = false } = {}) {
  const s = active(cwd);
  if (!s) return { ended: null };
  rmSync(currentFile(cwd));
  if (discard) rmSync(join(cwd, DIR, s.id), { recursive: true, force: true });
  return { ended: s.id, steps: s.journal.steps.length };
}
