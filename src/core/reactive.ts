// March — fine-grained reactive core (TypeScript).
// Push-pull graph (dirty / check marking, lazy pull), glitch free, synchronous by default; `batch` defers effects.
// Ownership tree: every computation created while another one runs is owned by it and disposed when the owner re-runs or
// is disposed, together with its `onCleanup` callbacks. That is how listeners, timers and requests clean up automatically.

import { merr, mwarn } from "./err.ts";

const CLEAN = 0, CHECK = 1, DIRTY = 2;
type State = typeof CLEAN | typeof CHECK | typeof DIRTY;

export type Equals<T> = false | ((a: T, b: T) => boolean);
/** Read-only reactive value. */
export interface Accessor<T> { (): T; peek(): T }
/** Writable signal. */
export interface Signal<T> extends Accessor<T> { set(v: T): T; update(fn: (v: T) => T): T; readonly signal: true; displayName?: string }
export type Cleanup = () => void;

declare global {
  /**
   * False in a production build: the March esbuild plugin defines `globalThis.__MARCH_DEV__` from process.env.NODE_ENV
   * (march build and the CDN build set it), and development-only code guarded by `globalThis.__MARCH_DEV__ !== false`
   * (warnings, argument checks, component names on errors) is left out of the bundle. Unset anywhere else: kept.
   */
  var __MARCH_DEV__: boolean | undefined;
}
/**
 * Development switches: `DEV.enabled` (default true) turns March's development warnings on or off, and `DEV.warn` is the
 * function that receives them (default: `console.warn("[march]", …)`). A production build removes the checks entirely.
 */
export const DEV: { enabled: boolean; warn: (...a: unknown[]) => void } = { warn: (...a) => console.warn("[march]", ...a), enabled: true };

class OwnerNode {
  /** What it owns: one owner as is (a list row's one effect: no array), more in an array. */
  owned: OwnerNode | OwnerNode[] | null = null;
  cleanups: Cleanup[] | null = null;
  context: Map<symbol, unknown> | null = null;
  disposed = false;
  parent: OwnerNode | null;
  constructor(parent: OwnerNode | null) { this.parent = parent; }
}
/** Opaque owner handle (component branch, effect, root). */
export type Owner = OwnerNode;

/** Who reads a node: one computation (the common case, no Set) or a Set of them. */
type Observers = Computation | Set<Computation> | null;
interface Source { observers: Observers; /** called when its last observer leaves (selector keys) */ drop?(): void }
/** Calls fn for every observer (a copy-free walk over the one-or-many slot). */
function forObservers(o: Observers, fn: (c: Computation) => void): void {
  if (o instanceof Set) for (const c of o) fn(c);
  else if (o) fn(o);
}

class Computation extends OwnerNode implements Source {
  state: State = DIRTY;
  /** What it read last run (an array: the observer set of each source already rules out duplicates). */
  sources: Source[] | null = null;
  /** While it runs: how many of `sources` it has read so far (the rest: the last run's, not read again yet). */
  si = 0;
  observers: Observers = null;
  equals: (a: unknown, b: unknown) => boolean = Object.is;
  fn: (prev: unknown) => unknown;
  value: unknown;
  effect: boolean;
  constructor(fn: (prev: unknown) => unknown, value: unknown, effect: boolean, parent: OwnerNode | null) { super(parent); this.fn = fn; this.value = value; this.effect = effect; }
}

class SignalNode implements Source {
  observers: Observers = null;
  equals: (a: unknown, b: unknown) => boolean;
  value: unknown;
  constructor(value: unknown, equals?: Equals<unknown>) { this.value = value; this.equals = equals === false ? () => false : equals ?? Object.is; }
}

let Listener: Computation | null = null;
let Owner: OwnerNode | null = null;
let batchDepth = 0;
let queue: Computation[] = [];
let flushing = false;
let batchEnd: Array<() => void> = [];

// A computation keeps its subscriptions while it runs again: a source read at the same place as last time costs one
// comparison (no unsubscribe and subscribe again, no new array). When the reads take another order, the last run's
// sources not read again yet are dropped (the one being read stays: a selector key must not leave its map).
/** Reads tracked so far (any computation): a template's one effect compares it around a part on its first run, and a
 * part that read nothing is not run again (as a part with its own effect, it would never run again). */
let reads = 0;
/** Compiler output (not for direct use): how many tracked signal reads have happened so far. The compiler compares it
 * around a template part to learn whether the part read any signal; a part that read none is not run again. */
export const _rd = (): number => reads;
function track(node: Source): void {
  const l = Listener;
  if (!l) return;
  reads++;
  let src = l.sources;
  const i = l.si;
  // the same source at the same place as last run: one comparison
  if (src && src[i] === node) { l.si = i + 1; return; }
  const obs = node.observers;
  if (src && i < src.length) {
    const k = src.indexOf(node);
    if (k >= 0 && k < i) return; // read before in this run
    for (let j = i; j < src.length; j++) if (src[j] !== node) unlink(src[j]!, l);
    src = l.sources = i ? (src.length = i, src) : null;
    if (k < 0) node.observers = !obs ? l : obs instanceof Set ? obs.add(l) : new Set([obs, l]);
  } else if (obs === l || (obs instanceof Set && obs.has(l))) return; // read before in this run
  else node.observers = !obs ? l : obs instanceof Set ? obs.add(l) : new Set([obs, l]);
  // exact-size arrays for the first two sources (a push onto a one-element array would allocate room for 17)
  if (src && src.length > 1) src.push(node); else l.sources = src ? [src[0] as Source, node] : [node];
  l.si = (l.sources as Source[]).length;
}
/** `c` stops reading `x`. */
function unlink(x: Source, c: Computation): void {
  const o = x.observers;
  if (o === c || (o instanceof Set && o.delete(c) && !o.size)) x.observers = null;
  if (x.drop && !x.observers) x.drop();
}

function markObservers(node: Source, state: State): void {
  // the computation running now still holds last run's subscriptions: a source it has not read again in this run does
  // not wake it (as when it unsubscribed before running)
  // (a plain loop: no callback per write)
  const o = node.observers;
  if (o instanceof Set) { for (const c of o) if (c !== Listener || readAgain(c, node)) mark(c, state); }
  else if (o && (o !== Listener || readAgain(o, node))) mark(o, state);
}
function readAgain(o: Computation, node: Source): boolean {
  const k = o.sources ? o.sources.indexOf(node) : -1;
  return k >= 0 && k < o.si;
}
function mark(o: Computation, state: State): void {
  const was = o.state;
  if (was >= state) return;
  o.state = state;
  // an effect is queued once (when it leaves CLEAN); a computed passes CHECK on to its own observers
  if (!o.effect) markObservers(o, CHECK);
  else if (was === CLEAN) queue.push(o);
}

function cleanNode(c: Computation): void {
  if (c.sources) {
    const src = c.sources;
    for (let i = 0; i < src.length; i++) unlink(src[i]!, c);
    c.sources = null;
  }
  disposeChildren(c);
}

function disposeChildren(o: OwnerNode): void {
  const w = o.owned;
  if (w) {
    if (Array.isArray(w)) for (let i = w.length - 1; i >= 0; i--) disposeOwner(w[i] as OwnerNode);
    else disposeOwner(w);
    o.owned = null;
  }
  if (o.cleanups) {
    const cs = o.cleanups;
    o.cleanups = null;
    for (let i = cs.length - 1; i >= 0; i--) {
      try { (cs[i] as Cleanup)(); } catch (e) { handleError(e, o.parent); }
    }
  }
}

function disposeOwner(o: OwnerNode): void {
  if (o.disposed) return;
  o.disposed = true;
  if (o instanceof Computation) {
    cleanNode(o);
    o.state = CLEAN;
    forObservers(o.observers, (x) => { const i = x.sources?.indexOf(o) ?? -1; if (i >= 0) x.sources!.splice(i, 1); });
    o.observers = null;
  } else disposeChildren(o);
}

/** The current owner owns `o` (disposed with it). */
function adopt(o: OwnerNode): void {
  const p = Owner;
  if (p) { const w = p.owned; if (!w) p.owned = o; else if (Array.isArray(w)) w.push(o); else p.owned = [w, o]; }
}

/** Bring a computation up to date (pull). */
function update(c: Computation): void {
  if (c.disposed) return;
  if (c.state === CHECK) {
    const src = c.sources;
    if (src) for (let i = 0; i < src.length; i++) {
      const s = src[i];
      if (s instanceof Computation) {
        update(s);
        if ((c.state as State) === DIRTY) break;
      }
    }
  }
  if (c.state === DIRTY) {
    c.state = CLEAN; // a write during run() marks it dirty again and re-queues it
    run(c);
  } else c.state = CLEAN;
}

function run(c: Computation): void {
  if (c.owned || c.cleanups) disposeChildren(c);
  const prevL = Listener, prevO = Owner;
  Listener = c; Owner = c; c.si = 0;
  let next: unknown;
  try {
    next = c.fn(c.value);
  } catch (e) {
    Listener = prevL; Owner = prevO; if (c.sources && c.si < c.sources.length) settle(c);
    c.state = CLEAN;
    handleError(e, c);
    return;
  }
  Listener = prevL; Owner = prevO;
  if (c.sources && c.si < c.sources.length) settle(c);
  if (!c.effect && !c.equals(c.value, next)) {
    c.value = next;
    // the same marking as a written signal: an observer already DIRTY was marked (its effects queued, its own observers
    // CHECK) when it became so, and it is clean again only after re-reading this value; a clean effect is queued once
    markObservers(c, DIRTY);
  } else c.value = next;
}

/** After a run: drop the last run's sources it did not read again. */
function settle(c: Computation): void {
  const src = c.sources, n = c.si;
  if (src && n < src.length) { for (let i = n; i < src.length; i++) unlink(src[i]!, c); c.sources = n ? (src.length = n, src) : null; }
}

function flush(): void {
  if (flushing || batchDepth || !queue.length) return; // nothing queued: no try/finally, no new queue array
  flushing = true;
  try {
    for (let i = 0; i < queue.length; i++) {
      const e = queue[i] as Computation;
      // an effect marked by a write runs here (no update() call); one marked CHECK by a computed is pulled first
      if (e.state === DIRTY) { if (!e.disposed) { e.state = CLEAN; run(e); } }
      else if (e.state !== CLEAN && !e.disposed) update(e);
      if (i > 100_000) throw merr("M2016", globalThis.__MARCH_DEV__ !== false && "effect loop did not settle (an effect writes a signal it reads). Fix: do not write a signal the same effect reads; use computed()");
    }
  } finally {
    queue.length = 0; // the same array next time: no new array per flush
    flushing = false;
  }
}

const REACTIVE = Symbol.for("m.reactive");
/** True for signals, computeds and compiler thunks (functions that should be treated as live values). */
export const isReactive = (v: unknown): v is (() => unknown) => typeof v === "function" && (v as unknown as Record<symbol, unknown>)[REACTIVE] === true;
/**
 * Mark a function as live, so March calls it again when the signals it reads change; returns the same function. The
 * compiler wraps non-constant JSX expressions with it; it is for hand-written `h()` code, not for `.jsx` files.
 */
export function reactive<F extends (...a: never[]) => unknown>(fn: F): F {
  (fn as unknown as Record<symbol, unknown>)[REACTIVE] = true;
  return fn;
}

/**
 * Create a signal: a value holder that re-runs only the bindings, computeds and effects that read it when it is
 * written. Read `count()`, write `count.set(v)` / `count.update(fn)`, read without subscribing `count.peek()`. In `.jsx`,
 * `let $count = 0` compiles to this.
 */
export function signal<T>(value: T, opts?: { equals?: Equals<T>; name?: string }): Signal<T> {
  // a cell (accessor, node, shared peek) with the signal's own equality; update is shared too (it reads `this`), set is
  // a closure: it is passed around unbound
  const read = _cell(value, opts?.equals as Equals<unknown> | undefined) as unknown as Signal<T>, node = (read as unknown as Cell<T>).n;
  const w = read as unknown as Record<string | symbol, unknown>;
  w["set"] = (v: T): T => {
    if (Listener && !Listener.effect && (globalThis.__MARCH_DEV__ !== false && DEV.enabled)) DEV.warn(mwarn("M2017", `writing signal${opts?.name ? ` "${opts.name}"` : ""} in computed(). Fix: write it in an effect or event handler`));
    write(node, v);
    return v;
  };
  w["update"] = updateSignal;
  w["signal"] = true;
  if (opts?.name) w["displayName"] = opts.name;
  return read;
}

function updateSignal(this: Signal<unknown> & { n: SignalNode }, fn: (v: unknown) => unknown): unknown { return this.set(fn(this.n.value)); }
/** Write a node: observers are marked and run unless the value is equal (by the node's equality) and not forced. */
function write(n: SignalNode, v: unknown, force?: boolean): void {
  if (!force && n.equals(n.value, v)) return;
  n.value = v;
  markObservers(n, DIRTY);
  flush();
}

/** A bare signal for list rows (<For>): the accessor plus `peek`, written with _setCell. No per-row method closures. */
export interface Cell<T> extends Accessor<T> { n: SignalNode }
function peekCell(this: Cell<unknown>): unknown { return this.n.value; }
export function _cell<T>(value: T, equals?: Equals<unknown>): Cell<T> {
  const n = new SignalNode(value, equals);
  const f = (() => { track(n); return n.value as T; }) as Cell<T>;
  f.n = n;
  f.peek = peekCell as () => T;
  (f as unknown as Record<symbol, unknown>)[REACTIVE] = true;
  return f;
}
export function _setCell<T>(f: Cell<T>, v: T, force?: boolean): void { write(f.n, v, force); }

/** A selector's node for one key (no closure per key: it leaves its map through the shared drop()). */
class SelectorKey implements Source {
  observers: Observers = null;
  m: Map<unknown, SelectorKey>; k: unknown;
  constructor(m: Map<unknown, SelectorKey>, k: unknown) { this.m = m; this.k = k; }
  drop(): void { this.m.delete(this.k); }
}
/**
 * Selector: `const isSelected = selector(() => $selected)`, then `isSelected(row.id)` in each row. A row reading it
 * re-runs only when its own answer changes (the old and the new key), not on every change of the source: choosing one
 * row in 1.000 wakes two rows, not 1.000.
 */
export function selector<T>(source: () => T, equals: (key: T, value: T) => boolean = Object.is): (key: T) => boolean {
  // one source node per key that is read; a node leaves the map when its last reader goes
  const map = new Map<unknown, SelectorKey>();
  let prev: T;
  effect(() => {
    const v = source(), p = prev;
    prev = v;
    if (p !== v) for (const k of [p, v]) { const n = map.get(k); if (n) markObservers(n, DIRTY); }
  });
  return (key: T): boolean => {
    if (Listener) {
      let n = map.get(key);
      if (!n) map.set(key, (n = new SelectorKey(map, key)));
      track(n);
    }
    return equals(key, prev);
  };
}

/**
 * Make a read-only value derived from other signals: cached, and recalculated only when a signal it read has changed
 * and someone reads it again. `const $double = $count * 2` in a component compiles to one.
 */
export function computed<T>(fn: (prev: T | undefined) => T, opts?: { equals?: Equals<T> }): Accessor<T> {
  const c = new Computation(fn as (prev: unknown) => unknown, undefined, false, Owner);
  if (opts?.equals === false) c.equals = () => false;
  else if (opts?.equals) c.equals = opts.equals as (a: unknown, b: unknown) => boolean;
  adopt(c);
  const read = (() => {
    if (c.state !== CLEAN) update(c);
    track(c);
    return c.value as T;
  }) as Accessor<T>;
  (read as unknown as Record<string | symbol, unknown>)["peek"] = () => { if (c.state !== CLEAN) update(c); return c.value as T; };
  (read as unknown as Record<symbol, unknown>)[REACTIVE] = true;
  return read;
}

/**
 * Run `fn` now, and again whenever a signal it read changes; use it for side effects (storage, timers, third-party
 * widgets), not to derive values. Inside a component or another effect it is owned and stops with its owner; the
 * returned function stops it earlier. `onCleanup` inside `fn` runs before each re-run and when it stops.
 */
export function effect(fn: () => void): Cleanup {
  const c = new Computation(fn as (prev: unknown) => unknown, undefined, true, Owner);
  adopt(c);
  if (batchDepth) queue.push(c);
  else { c.state = CLEAN; run(c); flush(); }
  return () => disposeOwner(c);
}

/**
 * Run `fn` and hold back every effect until it ends, so several signal writes cause one update. Event handlers already
 * run inside a batch. Returns `fn()`'s value.
 */
export function batch<T>(fn: () => T): T {
  batchDepth++;
  try { return fn(); } finally {
    if (--batchDepth === 0) {
      if (batchEnd.length) { const cbs = batchEnd; batchEnd = []; for (const cb of cbs) cb(); }
      flush();
    }
  }
}
/** True inside batch(). */
export const isBatching = (): boolean => batchDepth > 0;
/** Run `fn` when the outermost batch ends (immediately when not batching). */
export function afterBatch(fn: () => void): void { if (batchDepth > 0) batchEnd.push(fn); else fn(); }

/** Run `fn` now and return its result; signals read inside do not become dependencies of the binding, computed or effect that is running. */
export function untrack<T>(fn: () => T): T {
  const prev = Listener;
  Listener = null;
  try { return fn(); } finally { Listener = prev; }
}

/**
 * Register `fn` to run when the current owner (a component, an effect, a list row) is disposed, or, for an effect, before
 * it runs again: where you stop a timer or remove a listener. Does nothing outside an owner (a development warning says so).
 */
export function onCleanup(fn: Cleanup): Cleanup {
  if (Owner) (Owner.cleanups ??= []).push(fn);
  else if ((globalThis.__MARCH_DEV__ !== false && DEV.enabled)) DEV.warn(mwarn("M2018", "onCleanup() outside a component or effect never runs. Fix: call it inside a component, effect or createRoot()"));
  return fn;
}

/**
 * Run `fn(dispose)` in a new ownership scope that owns the effects, computeds and components created inside; call
 * `dispose` to stop them all. It is a child of the current owner unless `parent` is `null`. Returns `fn`'s value.
 */
export function createRoot<T>(fn: (dispose: Cleanup) => T, parent: Owner | null = Owner): T {
  const root = new OwnerNode(parent);
  const prevO = Owner, prevL = Listener;
  Owner = root; Listener = null;
  try { return batch(() => fn(() => disposeOwner(root))); } finally { Owner = prevO; Listener = prevL; }
}

/** The current reactive owner (capture it before an await, resume with runWithOwner). */
export const getOwner = (): Owner | null => Owner;
/** runWithOwner for a function of two arguments (not for direct use): no closure per call (a keyed list's rows). */
export function _runIn<A, B, T>(owner: Owner | null, fn: (a: A, b: B) => T, a: A, b: B): T {
  const prevO = Owner, prevL = Listener;
  Owner = owner; Listener = null;
  try { return fn(a, b); } finally { Owner = prevO; Listener = prevL; }
}
/** Run `fn` as if inside the component or effect that `owner` (from `getOwner()`) belongs to, so `onCleanup`, `useContext` and child components work after an `await`, in a timer or in a callback. */
export function runWithOwner<T>(owner: Owner | null, fn: () => T): T {
  const prevO = Owner, prevL = Listener;
  Owner = owner; Listener = null;
  try { return fn(); } finally { Owner = prevO; Listener = prevL; }
}

// Async components: the compiler rewrites `await x` to `_enter(owner, await _leave(x))` so code after an await runs with
// the component's owner again. The owner is reset when the continuation ends.
// _leave does not touch the owner: when an async function is called without being awaited, the caller keeps running
// synchronously after the inner `await` and must keep its own owner. The continuation restores its owner via _enter.
/** Compiler output for async components (not for direct use): marks the awaited value in `await _leave(x)`; returns it unchanged. */
export function _leave<T>(value: T): T { return value; }
/** Compiler output for async components (not for direct use): `await x` becomes `_enter(owner, await _leave(x))`, which puts the component's owner back after the await so cleanups and child components still belong to it. */
export function _enter<T>(owner: Owner | null, value: T): T {
  Owner = owner; Listener = null;
  queueMicrotask(() => { if (Owner === owner) Owner = null; });
  return value;
}

// ------------------------------------------------------------------ errors
const ERROR = Symbol("m.error");
let errorHook: ((e: unknown, handled: boolean) => void) | null = null;
/** Observe every error a boundary handles (handled) or that escapes (march/errors installs itself here). */
export function setErrorHook(fn: ((e: unknown, handled: boolean) => void) | null): void { errorHook = fn; }
function handleError(err: unknown, owner: OwnerNode | null): void {
  for (let o = owner; o; o = o.parent) {
    const h = o.context?.get(ERROR) as ((e: unknown) => void) | undefined;
    if (h) { errorHook?.(err, true); h(err); return; }
  }
  errorHook?.(err, false);
  queueMicrotask(() => { throw err; });
}
/**
 * Run `fn` and send the errors of the effects, computeds and components created inside it (now or on a later re-run) to
 * `handler` instead of crashing the page. `<Try>` is built on it. Returns `fn()`, or `undefined` if `fn` threw.
 */
export function catchError<T>(fn: () => T, handler: (e: unknown) => void): T | undefined {
  const o = new OwnerNode(Owner);
  adopt(o);
  (o.context = new Map()).set(ERROR, handler);
  const prevO = Owner;
  Owner = o;
  try { return fn(); } catch (e) { handleError(e, o); return undefined; } finally { Owner = prevO; }
}
export { handleError as reportError };

// ------------------------------------------------------------------ context
export interface Context<T> { id: symbol; defaultValue: T; Provider: (props: { value: T; children?: unknown }) => unknown }
/**
 * Create a context: a way to pass a value down the component tree without props. Provide it with
 * `<Ctx.Provider value={x}>` (or `provide(Ctx, x)`) and read the nearest one below with `useContext(Ctx)`.
 */
export function context<T>(defaultValue?: T): Context<T> {
  const id = Symbol("m.context");
  const ctx: Context<T> = {
    id, defaultValue: defaultValue as T,
    Provider: (props) => {
      provide(ctx, props.value);
      const c = props.children;
      return typeof c === "function" && !c.length ? (c as () => unknown)() : c;
    },
  };
  return ctx;
}
/** Provide a context value for everything created after this call in the current owner. */
export function provide<T>(ctx: { id: symbol }, value: T): void {
  if (globalThis.__MARCH_DEV__ !== false && !Owner) throw merr("M2019", "provide() outside a component. Fix: call it inside a component or createRoot()");
  ((Owner as OwnerNode).context ??= new Map()).set(ctx.id, value);
}
/** Read the nearest provided value (or the default). */
export function useContext<T>(ctx: { id: symbol; defaultValue: T }): T {
  for (let o = Owner; o; o = o.parent) if (o.context?.has(ctx.id)) return o.context.get(ctx.id) as T;
  return ctx.defaultValue;
}

/** The current value of something that is either a plain value or a live accessor (signal, computed): calls it when live, otherwise returns it as is. */
export const read = <T>(v: T | (() => T)): T => (isReactive(v) ? (v as () => T)() : (v as T));

export const _internal = { Computation, disposeOwner };
/** A bare owner for a list row (<For>): run code in it with runWithOwner, dispose it with _dispose. */
export const _owner = (parent: Owner | null): Owner => new OwnerNode(parent);
export { disposeOwner as _dispose, adopt as _adopt, OwnerNode as _OwnerNode };
