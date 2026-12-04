// Structural JSON diff: what was added, removed or changed, by path. Objects are compared key by key (their key order
// does not matter); arrays by index, or by an id key (`arrayKey: "id"`) so a moved or inserted item is not "everything
// after it changed".

/** A path into a JSON value: object keys and array indexes. */
export type JsonPath = (string | number)[];
/** One change. `before` is missing for "add", `after` for "remove". */
export interface JsonChange { path: JsonPath; kind: "add" | "remove" | "change"; before?: unknown; after?: unknown }
export interface JsonDiffOptions {
  /** Match array items by this key (or function) instead of by index; items without one fall back to the index. */
  arrayKey?: string | ((item: unknown, index: number) => unknown) | undefined;
}

/** A node of the merged tree: both values at one path, and how many changes are below it (itself included). */
export interface JsonNode {
  key: string | number | null;
  path: JsonPath;
  kind: "same" | "add" | "remove" | "change";
  before?: unknown;
  after?: unknown;
  /** Children when both sides are the same kind of container (object or array). */
  children?: JsonNode[] | undefined;
  container?: "object" | "array" | undefined;
  /** The array item's id (arrays matched by `arrayKey`). */
  id?: unknown;
  changes: number;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const shape = (v: unknown): "object" | "array" | null => (Array.isArray(v) ? "array" : isObj(v) ? "object" : null);

function idOf(o: JsonDiffOptions, item: unknown, i: number): unknown {
  const k = o.arrayKey;
  if (!k) return undefined;
  if (typeof k === "function") return k(item, i);
  return isObj(item) ? item[k] : undefined;
}

function node(key: string | number | null, path: JsonPath, a: unknown, b: unknown, has: 0 | 1 | 2 | 3, o: JsonDiffOptions): JsonNode {
  // has: 1 = only before, 2 = only after, 3 = both
  if (has === 1) return { key, path, kind: "remove", before: a, changes: 1, container: shape(a) ?? undefined };
  if (has === 2) return { key, path, kind: "add", after: b, changes: 1, container: shape(b) ?? undefined };
  const sa = shape(a), sb = shape(b);
  if (!sa || sa !== sb) {
    const same = Object.is(a, b);
    return { key, path, kind: same ? "same" : "change", before: a, after: b, changes: same ? 0 : 1 };
  }
  const children: JsonNode[] = [];
  if (sa === "object") {
    const ra = a as Record<string, unknown>, rb = b as Record<string, unknown>;
    // the new order first, then keys only the old one had
    const keys = [...Object.keys(rb), ...Object.keys(ra).filter((k) => !(k in rb))];
    for (const k of keys) children.push(node(k, [...path, k], ra[k], rb[k], ((k in ra ? 1 : 0) | (k in rb ? 2 : 0)) as 1 | 2 | 3, o));
  } else {
    const xa = a as unknown[], xb = b as unknown[];
    const ids = o.arrayKey ? new Map<unknown, number>() : null;
    if (ids) xa.forEach((x, i) => { const id = idOf(o, x, i); if (id !== undefined && !ids.has(id)) ids.set(id, i); });
    const used = new Set<number>();
    xb.forEach((x, j) => {
      const id = ids ? idOf(o, x, j) : undefined;
      let i: number | undefined;
      if (id !== undefined) i = ids!.get(id);
      else if (j < xa.length && (!ids || idOf(o, xa[j], j) === undefined)) i = j;
      if (i !== undefined && !used.has(i)) { used.add(i); const n = node(j, [...path, j], xa[i], x, 3, o); if (id !== undefined) n.id = id; children.push(n); }
      else { const n = node(j, [...path, j], undefined, x, 2, o); if (id !== undefined) n.id = id; children.push(n); }
    });
    xa.forEach((x, i) => {
      if (used.has(i)) return;
      const n = node(i, [...path, i], x, undefined, 1, o);
      const id = idOf(o, x, i);
      if (id !== undefined) n.id = id;
      children.push(n);
    });
  }
  const changes = children.reduce((s, c) => s + c.changes, 0);
  return { key, path, kind: "same", before: a, after: b, children, container: sa, changes };
}

/** The merged tree of two JSON values (the root has key null and path []). */
export function jsonTree(before: unknown, after: unknown, o: JsonDiffOptions = {}): JsonNode {
  return node(null, [], before, after, 3, o);
}

/** The changes between two JSON values, by path: `diffJson(a, b, { arrayKey: "id" })`. */
export function diffJson(before: unknown, after: unknown, o: JsonDiffOptions = {}): JsonChange[] {
  const out: JsonChange[] = [];
  const visit = (n: JsonNode): void => {
    if (n.kind === "add") out.push({ path: n.path, kind: "add", after: n.after });
    else if (n.kind === "remove") out.push({ path: n.path, kind: "remove", before: n.before });
    else if (n.kind === "change") out.push({ path: n.path, kind: "change", before: n.before, after: n.after });
    else n.children?.forEach(visit);
  };
  visit(jsonTree(before, after, o));
  return out;
}

/** A path as text: `$.users[2].name`. */
export function formatPath(path: JsonPath): string {
  return path.reduce<string>((s, p) => (typeof p === "number" ? `${s}[${p}]` : /^[A-Za-z_$][\w$]*$/.test(p) ? `${s}.${p}` : `${s}[${JSON.stringify(p)}]`), "$");
}
