// Bins (march/video/pro/bins): folders of media, sequences and subclips; labels and color tags; clip metadata; search;
// smart collections (saved rules that fill themselves). Stored in `project.ext.bins`, so the core round-trips it.
//
// Pseudocode:
//   STATE bins tree (id, name, parent, items, color)
//   DERIVE items of a bin, a path, a search (name, metadata, tags; typo tolerant prefix match)
//   DERIVE smart collection = rules (field op value, all|any) over every item
//   EMIT new project (pure)
import { type MediaRef, type Project, type Time, newId } from "./model.ts";

/** Color tags (theme tokens; the UI draws them with --m-cat-N). */
export const LABEL_COLORS = ["cat-1", "cat-2", "cat-3", "cat-4", "cat-5", "cat-6", "cat-7", "cat-8"] as const;

export type ItemKind = "media" | "sequence" | "subclip";

/** One thing in a bin. Subclips point at a media item with their own in and out. */
export interface BinItem {
  id: string;
  kind: ItemKind;
  /** Media or sequence id (subclip: the media it cuts from). */
  ref: string;
  name?: string | undefined;
  in?: Time | undefined;
  out?: Time | undefined;
  label?: string | undefined;
  tags?: string[] | undefined;
  rating?: number | undefined;
  /** Free metadata: scene, take, camera, notes, … */
  meta?: Record<string, string | number | boolean> | undefined;
}

export interface Bin {
  id: string;
  name: string;
  parent?: string | undefined;
  color?: string | undefined;
  items: string[];
}

export type RuleOp = "is" | "not" | "contains" | "starts" | ">" | "<" | "has";

/** One rule of a smart collection: `kind is media`, `meta.camera is A`, `duration > 10`, `tags has interview`. */
export interface Rule {
  field: string;
  op: RuleOp;
  value: string | number | boolean;
}

export interface SmartCollection {
  id: string;
  name: string;
  match: "all" | "any";
  rules: Rule[];
}

export interface BinState {
  bins: Bin[];
  items: BinItem[];
  smart: SmartCollection[];
}

/**
 * The bins of a project: the stored ones (`ext.bins`) or a root bin with every media item. Media and nested sequences
 * added since (not compound clips) join the root bin, so the bins never miss a project item.
 */
export function binsOf(p: Project): BinState {
  let s = (p.ext?.["bins"] as BinState | undefined) ?? { bins: [{ id: "root", name: "Project", items: [] }], items: [], smart: [] };
  for (const m of p.media ?? []) s = addItem(s, "media", m.id, m.name);
  for (const q of p.sequences ?? []) if (!q.ext?.["compound"]) s = addItem(s, "sequence", q.id, q.name);
  return s;
}

/** Writes the bins back (immutable). */
export const withBins = (p: Project, s: BinState): Project => ({ ...p, ext: { ...(p.ext ?? {}), bins: s } });

/** A new bin under `parent` (default the root). */
export function addBin(s: BinState, name: string, parent = "root", color?: string): { state: BinState; id: string } {
  const id = newId("b");
  return { id, state: { ...s, bins: [...s.bins, { id, name, parent, items: [], ...(color ? { color } : {}) }] } };
}

/** Removes a bin; its items and sub-bins move to its parent. */
export function removeBin(s: BinState, id: string): BinState {
  const b = s.bins.find((x) => x.id === id);
  if (!b || id === "root") return s;
  const parent = b.parent ?? "root";
  return {
    ...s,
    bins: s.bins.filter((x) => x.id !== id).map((x) => x.id === parent ? { ...x, items: [...x.items, ...b.items] } : x.parent === id ? { ...x, parent } : x),
  };
}

/** Moves items into a bin (from wherever they were). */
export function moveItems(s: BinState, ids: readonly string[], to: string): BinState {
  const set = new Set(ids);
  return { ...s, bins: s.bins.map((b) => b.id === to ? { ...b, items: [...b.items.filter((i) => !set.has(i)), ...ids] } : { ...b, items: b.items.filter((i) => !set.has(i)) }) };
}

/** Changes fields of items (label, tags, rating, meta, name). */
export function updateItems(s: BinState, ids: readonly string[], patch: Partial<Omit<BinItem, "id" | "kind" | "ref">>): BinState {
  const set = new Set(ids);
  return { ...s, items: s.items.map((it) => (set.has(it.id) ? { ...it, ...patch, ...(patch.meta ? { meta: { ...(it.meta ?? {}), ...patch.meta } } : {}) } : it)) };
}

/** Adds a subclip of a media item to a bin. */
export function addSubclip(s: BinState, media: string, inT: Time, outT: Time, name: string, bin = "root"): { state: BinState; id: string } {
  const id = newId("s");
  const item: BinItem = { id, kind: "subclip", ref: media, in: inT, out: outT, name };
  return { id, state: { ...s, items: [...s.items, item], bins: s.bins.map((b) => (b.id === bin ? { ...b, items: [...b.items, id] } : b)) } };
}

/** Adds a project item (media or sequence) to a bin. */
export function addItem(s: BinState, kind: ItemKind, ref: string, name: string | undefined, bin = "root"): BinState {
  if (s.items.some((i) => i.ref === ref && i.kind === kind)) return s;
  const item: BinItem = { id: ref, kind, ref, ...(name ? { name } : {}) };
  return { ...s, items: [...s.items, item], bins: s.bins.map((b) => (b.id === bin ? { ...b, items: [...b.items, ref] } : b)) };
}

/** Breadcrumb of a bin (root first). */
export function binPath(s: BinState, id: string): Bin[] {
  const out: Bin[] = [];
  let b = s.bins.find((x) => x.id === id);
  while (b) { out.unshift(b); b = b.parent ? s.bins.find((x) => x.id === b!.parent) : undefined; }
  return out;
}

/** Sub-bins of a bin. */
export const childBins = (s: BinState, id: string): Bin[] => s.bins.filter((b) => (b.parent ?? (b.id === "root" ? undefined : "root")) === id && b.id !== id);

/** A field of an item for rules and search: kind, name, label, rating, tags, duration, meta.<key>, media.<key>. */
export function fieldOf(it: BinItem, field: string, media?: MediaRef): unknown {
  if (field.startsWith("meta.")) return it.meta?.[field.slice(5)];
  if (field.startsWith("media.")) return (media as unknown as Record<string, unknown> | undefined)?.[field.slice(6)];
  if (field === "duration") return it.out !== undefined && it.in !== undefined ? it.out - it.in : media?.duration;
  if (field === "name") return it.name ?? media?.name ?? it.ref;
  return (it as unknown as Record<string, unknown>)[field];
}

/** True when an item passes one rule. */
export function passes(it: BinItem, r: Rule, media?: MediaRef): boolean {
  const v = fieldOf(it, r.field, media);
  const s = String(v ?? "").toLocaleLowerCase(), w = String(r.value).toLocaleLowerCase();
  switch (r.op) {
    case "is": return s === w;
    case "not": return s !== w;
    case "contains": return s.includes(w);
    case "starts": return s.startsWith(w);
    case ">": return Number(v) > Number(r.value);
    case "<": return Number(v) < Number(r.value);
    case "has": return Array.isArray(v) ? v.some((x) => String(x).toLocaleLowerCase() === w) : v !== undefined && v !== "" && v !== false;
  }
}

/** Items of a smart collection. */
export function collect(s: BinState, c: SmartCollection, media: readonly MediaRef[] = []): BinItem[] {
  const byId = new Map(media.map((m) => [m.id, m]));
  return s.items.filter((it) => {
    const m = byId.get(it.ref);
    return c.match === "all" ? c.rules.every((r) => passes(it, r, m)) : c.rules.some((r) => passes(it, r, m));
  });
}

/**
 * Search: every word must match the name, label, a tag or a metadata value (prefix match, Turkish-aware case, one
 * typo allowed for words of 4+ letters). Results are ranked: name hits first.
 */
export function search(s: BinState, query: string, media: readonly MediaRef[] = []): BinItem[] {
  const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return s.items;
  const byId = new Map(media.map((m) => [m.id, m]));
  const scored: [number, BinItem][] = [];
  for (const it of s.items) {
    const name = String(fieldOf(it, "name", byId.get(it.ref))).toLocaleLowerCase();
    const rest = [it.label ?? "", ...(it.tags ?? []), ...Object.values(it.meta ?? {}).map(String)].join(" ").toLocaleLowerCase();
    let score = 0;
    for (const w of words) {
      if (tokens(name).some((x) => near(x, w))) score += 2;
      else if (tokens(rest).some((x) => near(x, w))) score += 1;
      else { score = -1; break; }
    }
    if (score > 0) scored.push([score, it]);
  }
  return scored.sort((a, b) => b[0] - a[0]).map((x) => x[1]);
}

const tokens = (s: string): string[] => s.split(/[\s_\-.,/]+/).filter(Boolean);

/** Prefix match with one edit allowed for longer words. */
function near(token: string, word: string): boolean {
  if (token.startsWith(word)) return true;
  if (word.length < 4) return false;
  const a = token.slice(0, word.length + 1), b = word;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a[i + 1] === b[j]) i++;
    else if (a[i] === b[j + 1]) j++;
    else { i++; j++; }
  }
  return edits + Math.max(0, b.length - j) <= 1;
}
