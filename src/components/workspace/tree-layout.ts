// Tree layout for the structure views of march/workspace (OrgChart, MindMap, FamilyTree): pure functions, no DOM.
// Node sizes in, boxes out. Each subtree takes the room its widest level needs, a parent is centred over its
// children, levels line up (the largest node of a level sets its depth), collapsed subtrees take no room.
//   tidyTree(roots, { key, children, size }, { direction: "down" })      org charts, family trees
//   mindLayout(root, { key, children, size }, { sides: "both" })         a central topic, branches on both sides
//   elbowPath(parent, child, "down") / curvePath(parent, child, side)   connector path data between two boxes
// RTL: `rtl: true` mirrors the result horizontally (a "right" tree then grows to the left, first children on the right).

/** Which way a tree grows from its root. */
export type TreeDirection = "down" | "up" | "right" | "left";

/** How a layout reads the data. */
export interface TreeSource<T> {
  /** A stable key per node. */
  key: (node: T) => string;
  /** The node's children (none: a leaf). */
  children: (node: T) => readonly T[] | null | undefined;
  /** The node's box: [width, height] in px. */
  size: (node: T) => readonly [number, number];
}

/** Options of a layout. */
export interface TreeLayoutOptions {
  /** Which way it grows (default "down"). */
  direction?: TreeDirection | undefined;
  /** Px between siblings (default 16). */
  gap?: number | undefined;
  /** Px between levels (default 48). */
  levelGap?: number | undefined;
  /** Px around the whole drawing (default 24). */
  padding?: number | undefined;
  /** A collapsed node's children are left out. */
  collapsed?: ((key: string) => boolean) | undefined;
  /** Mirror horizontally (right-to-left pages). */
  rtl?: boolean | undefined;
}

/** One placed node. */
export interface PlacedNode<T> {
  key: string;
  node: T;
  /** Top-left corner and size, px, in the drawing's coordinates. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** 0 for a root. */
  depth: number;
  /** The parent's key (null for a root). */
  parent: string | null;
  /** 1: right of / below the root, -1: left (mind maps; 1 elsewhere). */
  side: 1 | -1;
  /** It has children (shown or collapsed). */
  branch: boolean;
  /** Its children are hidden. */
  collapsed: boolean;
  /** Position among its siblings (1-based) and their count: aria-posinset / aria-setsize. */
  pos: number;
  of: number;
}

/** A finished layout. */
export interface TreeLayout<T> {
  /** Every shown node, parents before children (pre-order). */
  nodes: PlacedNode<T>[];
  byKey: Map<string, PlacedNode<T>>;
  /** Size of the drawing, padding included. */
  width: number;
  height: number;
}

interface Rec<T> { key: string; node: T; w: number; h: number; kids: Rec<T>[]; branch: boolean; collapsed: boolean; depth: number; parent: string | null; side: 1 | -1; pos: number; of: number; b: number; d: number; span: number }

const horizontal = (d: TreeDirection): boolean => d === "right" || d === "left";

function build<T>(n: T, src: TreeSource<T>, o: TreeLayoutOptions, depth: number, parent: string | null, side: 1 | -1, pos: number, of: number, seen: Set<string>): Rec<T> {
  const key = src.key(n);
  const all = src.children(n) ?? [];
  const collapsed = all.length > 0 && !!o.collapsed?.(key);
  seen.add(key);
  const [w, h] = src.size(n);
  const r: Rec<T> = { key, node: n, w, h, kids: [], branch: all.length > 0, collapsed, depth, parent, side, pos, of, b: 0, d: 0, span: 0 };
  // a key met twice (a cycle in the data) is drawn once
  if (!collapsed) { const shown = all.filter((c) => !seen.has(src.key(c))); r.kids = shown.map((c, i) => build(c, src, o, depth + 1, key, side, i + 1, shown.length, seen)); }
  return r;
}

/** Breadth (across the levels) and depth size of a box for a direction; the span of its subtree. */
function measure<T>(r: Rec<T>, dir: TreeDirection, gap: number): number {
  r.b = horizontal(dir) ? r.h : r.w;
  r.d = horizontal(dir) ? r.w : r.h;
  const kids = r.kids.reduce((s, k, i) => s + measure(k, dir, gap) + (i ? gap : 0), 0);
  return (r.span = Math.max(r.b, kids));
}
/** Breadth centre of every node: children side by side under the parent's centre. Writes `x` (breadth) into `pos`. */
function placeBreadth<T>(r: Rec<T>, start: number, gap: number, out: Map<Rec<T>, number>): void {
  const c = start + r.span / 2;
  out.set(r, c);
  const kids = r.kids.reduce((s, k, i) => s + k.span + (i ? gap : 0), 0);
  let at = c - kids / 2;
  for (const k of r.kids) { placeBreadth(k, at, gap, out); at += k.span + gap; }
}
const walk = <T>(r: Rec<T>, fn: (r: Rec<T>) => void): void => { fn(r); for (const k of r.kids) walk(k, fn); };

/** Places a forest growing in `dir`; returns boxes relative to depth 0 at `depthStart`, breadth starting at 0. */
function forest<T>(roots: Rec<T>[], dir: TreeDirection, gap: number, levelGap: number, depthStart: number, levelOf: (r: Rec<T>) => number): { boxes: Map<Rec<T>, [number, number]>; breadth: number; depth: number } {
  const centres = new Map<Rec<T>, number>();
  let at = 0;
  for (const r of roots) { measure(r, dir, gap); placeBreadth(r, at, gap, centres); at += r.span + gap; }
  const breadth = Math.max(0, at - gap);
  // levels line up: the deepest box of a level sets where the next one starts
  const levelSize: number[] = [];
  for (const r of roots) walk(r, (x) => { const l = levelOf(x); levelSize[l] = Math.max(levelSize[l] ?? 0, x.d); });
  const levelAt: number[] = [];
  let d = depthStart;
  for (let l = 0; l < levelSize.length; l++) { levelAt[l] = d; d += (levelSize[l] ?? 0) + levelGap; }
  const boxes = new Map<Rec<T>, [number, number]>();
  for (const r of roots) walk(r, (x) => {
    const l = levelOf(x), c = centres.get(x) as number;
    // centred in its level's band, so lines between levels stay straight
    const dd = (levelAt[l] ?? 0) + ((levelSize[l] ?? 0) - x.d) / 2;
    boxes.set(x, [c - x.b / 2, dd]);
  });
  return { boxes, breadth, depth: d - levelGap - depthStart };
}

function finish<T>(recs: Rec<T>[], xy: Map<Rec<T>, [number, number]>, o: TreeLayoutOptions): TreeLayout<T> {
  const pad = o.padding ?? 24;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const r of recs) { const [x, y] = xy.get(r) as [number, number]; minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x + r.w); maxY = Math.max(maxY, y + r.h); }
  if (!recs.length) { minX = minY = 0; maxX = maxY = 0; }
  const width = maxX - minX + pad * 2, height = maxY - minY + pad * 2;
  const nodes: PlacedNode<T>[] = recs.map((r) => {
    const [x0, y0] = xy.get(r) as [number, number];
    let x = x0 - minX + pad;
    if (o.rtl) x = width - x - r.w;
    return { key: r.key, node: r.node, x, y: y0 - minY + pad, w: r.w, h: r.h, depth: r.depth, parent: r.parent, side: (o.rtl ? -r.side : r.side) as 1 | -1, branch: r.branch, collapsed: r.collapsed, pos: r.pos, of: r.of };
  });
  return { nodes, byKey: new Map(nodes.map((n) => [n.key, n])), width, height };
}
const flat = <T>(roots: Rec<T>[]): Rec<T>[] => { const out: Rec<T>[] = []; for (const r of roots) walk(r, (x) => out.push(x)); return out; };

/**
 * Lays out a tree (or a forest) growing `direction` from its roots: each parent centred over its children, levels
 * aligned, collapsed subtrees left out. `tidyTree([ceo], { key: (p) => p.id, children: (p) => p.reports, size: () => [180, 64] })`.
 */
export function tidyTree<T>(roots: readonly T[], src: TreeSource<T>, o: TreeLayoutOptions = {}): TreeLayout<T> {
  const dir = o.direction ?? "down", gap = o.gap ?? 16, levelGap = o.levelGap ?? 48;
  const seen = new Set<string>();
  const recs = roots.map((r, i) => build(r, src, o, 0, null, 1, i + 1, roots.length, seen));
  const f = forest(recs, dir, gap, levelGap, 0, (r) => r.depth);
  const xy = new Map<Rec<T>, [number, number]>();
  for (const [r, [b, d]] of f.boxes) {
    const dd = dir === "up" || dir === "left" ? f.depth - d - r.d : d;
    xy.set(r, horizontal(dir) ? [dd, b] : [b, dd]);
  }
  return finish(flat(recs), xy, o);
}

/** Options of mindLayout(). */
export interface MindLayoutOptions extends Omit<TreeLayoutOptions, "direction"> {
  /** "both" (default: balanced by size), "right" or "left". */
  sides?: "both" | "right" | "left" | undefined;
  /** Pin a first-level branch to a side (1 right, -1 left); others are balanced. */
  side?: ((node: unknown, index: number) => 1 | -1 | undefined) | undefined;
}

/**
 * Lays out a mind map: the root in the middle, its branches growing right and left (balanced by size unless pinned),
 * each side a tidy tree centred on the root.
 */
export function mindLayout<T>(root: T, src: TreeSource<T>, o: MindLayoutOptions = {}): TreeLayout<T> {
  const gap = o.gap ?? 12, levelGap = o.levelGap ?? 56;
  const seen = new Set<string>();
  const top = build(root, src, o, 0, null, 1, 1, 1, seen);
  const kids = top.kids;
  // balance: a branch goes to the lighter side, in order (pinned ones go where they are told)
  const spanOf = (r: Rec<T>): number => measure(r, "right", gap);
  const right: Rec<T>[] = [], left: Rec<T>[] = [];
  let rs = 0, ls = 0;
  const total = kids.reduce((s, k) => s + spanOf(k), 0);
  kids.forEach((k, i) => {
    const pinned = o.side?.(k.node, i);
    const s = o.sides === "right" ? 1 : o.sides === "left" ? -1 : pinned ?? (rs <= total / 2 && rs <= ls + spanOf(k) ? 1 : -1);
    if (s === 1) { right.push(k); rs += spanOf(k) + gap; } else { left.push(k); ls += spanOf(k) + gap; }
  });
  const setSide = (r: Rec<T>, s: 1 | -1): void => walk(r, (x) => { x.side = s; });
  right.forEach((r) => setSide(r, 1)); left.forEach((r) => setSide(r, -1));
  const xy = new Map<Rec<T>, [number, number]>();
  xy.set(top, [-top.w / 2, -top.h / 2]);
  const side = (list: Rec<T>[], s: 1 | -1): void => {
    if (!list.length) return;
    const f = forest(list, "right", gap, levelGap, 0, (r) => r.depth - 1);
    for (const [r, [b, d]] of f.boxes) {
      const y = b - f.breadth / 2;
      const x = s === 1 ? top.w / 2 + levelGap + d : -top.w / 2 - levelGap - d - r.w;
      xy.set(r, [x, y]);
    }
  };
  side(right, 1); side(left, -1);
  return finish(flat([top]), xy, o);
}

/** A box edge point. */
interface BoxLike { x: number; y: number; w: number; h: number }

/**
 * An elbow connector from a parent's edge to a child's edge (down: bottom centre → top centre through the middle of
 * the gap; right: right middle → left middle), with rounded corners of `radius`.
 */
export function elbowPath(a: BoxLike, b: BoxLike, direction: TreeDirection = "down", radius = 8): string {
  const f = (n: number): string => String(Math.round(n * 10) / 10);
  if (!horizontal(direction)) {
    const down = direction === "down" ? 1 : -1;
    const x1 = a.x + a.w / 2, y1 = down > 0 ? a.y + a.h : a.y, x2 = b.x + b.w / 2, y2 = down > 0 ? b.y : b.y + b.h;
    const my = (y1 + y2) / 2, dx = x2 - x1, r = Math.min(radius, Math.abs(dx) / 2, Math.abs(my - y1));
    if (Math.abs(dx) < 0.5) return `M${f(x1)} ${f(y1)}V${f(y2)}`;
    const sx = Math.sign(dx), sy = Math.sign(y2 - y1);
    return `M${f(x1)} ${f(y1)}V${f(my - sy * r)}Q${f(x1)} ${f(my)} ${f(x1 + sx * r)} ${f(my)}H${f(x2 - sx * r)}Q${f(x2)} ${f(my)} ${f(x2)} ${f(my + sy * r)}V${f(y2)}`;
  }
  const right = b.x + b.w / 2 >= a.x + a.w / 2 ? 1 : -1;
  const x1 = right > 0 ? a.x + a.w : a.x, y1 = a.y + a.h / 2, x2 = right > 0 ? b.x : b.x + b.w, y2 = b.y + b.h / 2;
  const mx = (x1 + x2) / 2, dy = y2 - y1, r = Math.min(radius, Math.abs(dy) / 2, Math.abs(mx - x1));
  if (Math.abs(dy) < 0.5) return `M${f(x1)} ${f(y1)}H${f(x2)}`;
  const sy = Math.sign(dy), sx = Math.sign(x2 - x1);
  return `M${f(x1)} ${f(y1)}H${f(mx - sx * r)}Q${f(mx)} ${f(y1)} ${f(mx)} ${f(y1 + sy * r)}V${f(y2 - sy * r)}Q${f(mx)} ${f(y2)} ${f(mx + sx * r)} ${f(y2)}H${f(x2)}`;
}

/** A smooth S-curve from a parent's side to a child's facing side (mind maps): left or right by where the child is. */
export function curvePath(a: BoxLike, b: BoxLike): string {
  const f = (n: number): string => String(Math.round(n * 10) / 10);
  const right = b.x + b.w / 2 >= a.x + a.w / 2;
  const x1 = right ? a.x + a.w : a.x, y1 = a.y + a.h / 2, x2 = right ? b.x : b.x + b.w, y2 = b.y + b.h / 2;
  const k = (x2 - x1) * 0.5;
  return `M${f(x1)} ${f(y1)}C${f(x1 + k)} ${f(y1)} ${f(x2 - k)} ${f(y2)} ${f(x2)} ${f(y2)}`;
}

/**
 * The nearest node in a direction from `from` (spatial keyboard moves): candidates must lie that way; the distance
 * along the move counts once, the sideways offset twice.
 */
export function nearestBox<T extends BoxLike & { key: string }>(from: T, all: readonly T[], dir: "up" | "down" | "left" | "right"): T | undefined {
  const cx = from.x + from.w / 2, cy = from.y + from.h / 2;
  let best: T | undefined, score = Infinity;
  for (const n of all) {
    if (n.key === from.key) continue;
    const dx = n.x + n.w / 2 - cx, dy = n.y + n.h / 2 - cy;
    const along = dir === "right" ? dx : dir === "left" ? -dx : dir === "down" ? dy : -dy;
    const side = dir === "left" || dir === "right" ? Math.abs(dy) : Math.abs(dx);
    if (along <= 1) continue;
    const s = along + side * 2;
    if (s < score) { score = s; best = n; }
  }
  return best;
}
