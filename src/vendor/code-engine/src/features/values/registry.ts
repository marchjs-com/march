// Value types: small editors for typed values in code (colour, angle, easing,
// temperature, units, money, dates…). A type says what it recognises, how it
// looks inline (optional), how it is edited, and how dragging changes it.
// Plugins add types with registerValueType; a language can restrict the set
// with `valueTypes: ['color', …]`.

import type { Token } from '../../lang/registry.ts';
import type { Editor } from '../../editor.ts';
import type { UiKit } from './popup.ts';

/** One recognised value; from/to are columns in the line. */
export interface Found<V = unknown> { from: number, to: number, text: string, value: V }
export type ValueMatch<V = unknown> = Found<V> & { type: ValueType<V> };
// Context members are methods (not function properties) so that a ValueType<V> can be stored as ValueType<unknown>.
/** What an editor gets: the value, ways to change it and the UI kit. */
export interface EditorContext<V = unknown> {
  value: V, text: string, type: ValueType<V>, phrases: Record<string, string>,
  set(value: V): void, setText(text: string): void, commit(): void, cancel(): void,
  onPreview(fn: (value: V) => void): void,
  ui: UiKit, editor: Editor,
}
/** What a hover card gets. */
export interface HoverContext<V = unknown> {
  value: V, text: string, type: ValueType<V>, phrases: Record<string, string>, ui: UiKit,
  editor: Editor, reposition(): void,
}
/**
 * tokens: token classes a match may start in ('' = plain code). Default: strings, numbers, plain.
 * click: types without an editor change on click (e.g. booleans).
 * hover: a preview card shown on hover (images, links). link: URL opened by Ctrl+click.
 */
export interface ValueType<V = unknown> {
  name: string,
  label: string,
  priority?: number,
  languages?: string[] | null,
  tokens?: string[],
  find(text: string, tokens: Token[], lang: string): Found<V>[],
  format(value: V, previous: Found<V>): string,
  inline?(value: V): { cls: string, width: number, color?: string, icon?: string } | null,
  editor?(ctx: EditorContext<V>): HTMLElement,
  scrub?(value: V, steps: number, fine: boolean): V,
  click?(value: V): V,
  hover?(ctx: HoverContext<V>): HTMLElement,
  link?(value: V, text: string): string | null,
}

const types = new Map<string, ValueType>();

export function registerValueType<V>(t: ValueType<V>) { types.set(t.name, t as ValueType); }
export function getValueType(name: string) { return types.get(name) ?? null; }
export function valueTypes() { return [...types.values()]; }

/** Token class at a column ('' when outside every token). */
export function tokenClassAt(tokens: Token[], col: number) {
  for (const t of tokens) { if (t.from <= col && col < t.to) return t.c; if (t.from > col) break; }
  return '';
}

export function matchAll<V>(re: RegExp, text: string, parse: (m: RegExpExecArray) => V | null | undefined): Found<V>[] {
  const out: Found<V>[] = [];
  re.lastIndex = 0;
  for (let m; (m = re.exec(text)); ) {
    if (!m[0]) { re.lastIndex++; continue; }
    const value = parse(m);
    if (value !== null && value !== undefined) out.push({ from: m.index, to: m.index + m[0].length, text: m[0], value });
  }
  return out;
}

const cache = new WeakMap<object, Map<string, ValueMatch[]>>();

/**
 * Typed values in one line, without overlaps (higher priority, then longer, wins).
 * lineTokens is the highlighter's (cached) token object.
 */
export function findValues(text: string, lineTokens: { tokens: Token[] }, lang: { name: string, valueTypes?: string[] }, enabled: string[] | null = null): ValueMatch[] {
  const key = lang.name + '|' + (enabled ? enabled.join(',') : '*');
  let byKey = cache.get(lineTokens);
  const hit = byKey?.get(key);
  if (hit) return hit;
  const tokens = lineTokens.tokens;
  const all: ValueMatch[] = [];
  for (const t of types.values()) {
    if (enabled && !enabled.includes(t.name)) continue;
    if (lang.valueTypes && !lang.valueTypes.includes(t.name)) continue;
    if (t.languages && !t.languages.includes(lang.name)) continue;
    const allowed = t.tokens ?? ['s', 'n', ''];
    for (const f of t.find(text, tokens, lang.name)) {
      if (!allowed.includes(tokenClassAt(tokens, f.from))) continue;
      all.push({ ...f, type: t });
    }
  }
  all.sort((a, b) => (b.type.priority ?? 0) - (a.type.priority ?? 0) || (b.to - b.from) - (a.to - a.from) || a.from - b.from);
  const out: ValueMatch[] = [];
  for (const m of all) if (!out.some((o) => o.from < m.to && m.from < o.to)) out.push(m);
  out.sort((a, b) => a.from - b.from);
  if (!byKey) cache.set(lineTokens, (byKey = new Map()));
  byKey.set(key, out);
  return out;
}
