// Operational transformation over change sets. A change set is the editor's own form ({from, to,
// insert}, ascending, in the coordinates of the text it applies to) together with that text's
// length. compose joins two consecutive change sets into one; transform makes two change sets
// made on the same text apply one after the other (both orders give the same text: the base of
// real-time collaboration); invert undoes one; mapPosThrough moves a position.
//
//   apply(apply(doc, a), transform(a, b)[1]) === apply(apply(doc, b), transform(a, b)[0])

import type { Change } from './changes.ts';

/** len = length of the text it applies to */
export type ChangeSet = { len: number, changes: Change[] };
/** retain / delete / insert */
export type Op = { r: number } | { d: number } | { i: string };

export function toOps(cs: ChangeSet): Op[] {
  const ops: Op[] = [];
  let at = 0;
  for (const c of cs.changes) {
    if (c.from < at || c.to < c.from || c.to > cs.len) throw new Error('bad change set');
    if (c.from > at) push(ops, { r: c.from - at });
    if (c.to > c.from) push(ops, { d: c.to - c.from });
    if (c.insert) push(ops, { i: c.insert });
    at = c.to;
  }
  if (cs.len > at) push(ops, { r: cs.len - at });
  return ops;
}
/** Appends an op, merging with the last one of the same kind; inserts go before deletes at one point. */
function push(ops: Op[], op: Op): void {
  const last = ops[ops.length - 1];
  if ('r' in op) { if (!op.r) return; if (last && 'r' in last) last.r += op.r; else ops.push({ r: op.r }); return; }
  if ('d' in op) { if (!op.d) return; if (last && 'd' in last) last.d += op.d; else ops.push({ d: op.d }); return; }
  if (!op.i) return;
  if (last && 'i' in last) { last.i += op.i; return; }
  if (last && 'd' in last) {
    const prev = ops[ops.length - 2];
    if (prev && 'i' in prev) prev.i += op.i; else ops.splice(ops.length - 1, 0, { i: op.i });
    return;
  }
  ops.push({ i: op.i });
}
export function fromOps(ops: Op[]): ChangeSet {
  const changes: Change[] = [];
  let at = 0, len = 0;
  for (let k = 0; k < ops.length; k++) {
    const op = ops[k];
    if ('r' in op) { at += op.r; len += op.r; continue; }
    // A run of inserts and deletes at one point is one change.
    let ins = '', del = 0;
    while (k < ops.length && !('r' in ops[k])) { const o = ops[k]; if ('i' in o) ins += o.i; else del += (o as { d: number }).d; k++; }
    k--;
    changes.push({ from: at, to: at + del, insert: ins });
    at += del; len += del;
  }
  return { len, changes };
}
/** Length of the text after the change set. */
export function lenAfter(cs: ChangeSet): number { return cs.changes.reduce((n, c) => n + c.insert.length - (c.to - c.from), cs.len); }

/** a then b (b in the text a leaves) as one change set. */
export function compose(a: ChangeSet, b: ChangeSet): ChangeSet {
  if (lenAfter(a) !== b.len) throw new Error('compose: lengths differ');
  const A = toOps(a), B = toOps(b);
  const out: Op[] = [];
  let i = 0, j = 0;
  let x: Op | undefined = clone(A[i++]);
  let y: Op | undefined = clone(B[j++]);
  while (x || y) {
    if (x && 'd' in x) { push(out, x); x = clone(A[i++]); continue; }
    if (y && 'i' in y) { push(out, y); y = clone(B[j++]); continue; }
    if (!x || !y) throw new Error('compose: ran out');
    const n = Math.min(size(x), size(y));
    if ('r' in x && 'r' in y) push(out, { r: n });
    else if ('i' in x && 'r' in y) push(out, { i: x.i.slice(0, n) });
    else if ('r' in x && 'd' in y) push(out, { d: n });
    // insert then delete: nothing remains
    x = rest(x, n) ?? clone(A[i++]);
    y = rest(y, n) ?? clone(B[j++]);
  }
  return fromOps(out);
}

/**
 * a and b made on the same text → [a', b'] with a then b' === b then a'. At the same point a's
 * insertion goes first (aFirst false: b's).
 */
export function transform(a: ChangeSet, b: ChangeSet, aFirst = true): [ChangeSet, ChangeSet] {
  if (a.len !== b.len) throw new Error('transform: lengths differ');
  const A = toOps(a), B = toOps(b);
  const a2: Op[] = [];
  const b2: Op[] = [];
  let i = 0, j = 0;
  let x = clone(A[i++]), y = clone(B[j++]);
  while (x || y) {
    if (x && 'i' in x && (aFirst || !(y && 'i' in y))) { push(a2, x); push(b2, { r: x.i.length }); x = clone(A[i++]); continue; }
    if (y && 'i' in y) { push(b2, y); push(a2, { r: y.i.length }); y = clone(B[j++]); continue; }
    if (x && 'i' in x) { push(a2, x); push(b2, { r: x.i.length }); x = clone(A[i++]); continue; }
    if (!x || !y) throw new Error('transform: ran out');
    const n = Math.min(size(x), size(y));
    if ('r' in x && 'r' in y) { push(a2, { r: n }); push(b2, { r: n }); }
    else if ('d' in x && 'r' in y) push(a2, { d: n });
    else if ('r' in x && 'd' in y) push(b2, { d: n });
    // both delete it: already gone for both
    x = rest(x, n) ?? clone(A[i++]);
    y = rest(y, n) ?? clone(B[j++]);
  }
  return [fromOps(a2), fromOps(b2)];
}

/** The change set that undoes cs on the text it was applied to. */
export function invert(cs: ChangeSet, text: string): ChangeSet {
  const out: Change[] = [];
  let d = 0;
  for (const c of cs.changes) {
    out.push({ from: c.from + d, to: c.from + d + c.insert.length, insert: text.slice(c.from, c.to) });
    d += c.insert.length - (c.to - c.from);
  }
  return { len: lenAfter(cs), changes: out };
}

/** Applies a change set to a string. */
export function applyChangeSet(text: string, cs: ChangeSet): string {
  if (text.length !== cs.len) throw new Error('apply: length differs');
  let out = '', at = 0;
  for (const c of cs.changes) { out += text.slice(at, c.from) + c.insert; at = c.to; }
  return out + text.slice(at);
}

function clone(o: Op | undefined): Op | undefined { return o && ('r' in o ? { r: o.r } : 'd' in o ? { d: o.d } : { i: o.i }); }
function size(o: Op): number { return 'r' in o ? o.r : 'd' in o ? o.d : o.i.length; }
/** What is left of an op after n. */
function rest(o: Op, n: number): Op | undefined {
  const s = size(o);
  if (n >= s) return undefined;
  return 'r' in o ? { r: s - n } : 'd' in o ? { d: s - n } : { i: o.i.slice(n) };
}
