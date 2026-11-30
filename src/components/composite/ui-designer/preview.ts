// DesignPreview: draws the designed file in this page without a build, from the JSX tree itself: HTML elements and
// the components you hand it (`components={{ Button, Stack, … }}`, or a whole module: `components={ui}`), with the
// literal props written in the file. Each element carries its source mark (`data-m-src="file:line:col"`), so it is a
// DesignCanvas `content` as is: a page builder in any app (no bundler, no eval: CSP-safe). What the file computes
// (a variable, a .map(), a handler) is not run: an expression child shows as a small `{…}` chip (or your own node).
import { effect, untrack, createRoot, onCleanup, type Cleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { literalValue } from "../../../designer/literal.ts";
import { literalOf, type JsxNode, type JsxDoc } from "../../../designer/jsx.ts";
import type { Designer } from "./designer.ts";

export interface DesignPreviewProps {
  /** The designer (createDesigner). @tr Tasarımcı (createDesigner). */
  designer: Designer;
  /** The components the file may use, by name (a module works: `import * as ui from "march/ui"`). @tr Dosyanın kullanabileceği bileşenler, ada göre (bir modül de olur: `import * as ui from "march/ui"`). */
  components: Readonly<Record<string, unknown>>;
  /** Which tree: the function it is written in (default: the default export's, else the first). @tr Hangi ağaç: içinde yazıldığı işlev (varsayılan: varsayılan dışa aktarımınki, yoksa ilki). */
  root?: MaybeFn<string | undefined>;
  /** The file's name in the marks (default: the file's path without the leading "/"; give DesignCanvas the same). @tr İşaretlerdeki dosya adı (varsayılan: başındaki "/" olmadan dosya yolu; DesignCanvas'a da aynısını ver). */
  file?: string | undefined;
  /** What an expression the preview does not run shows: true (a `{…}` chip, default), false (nothing) or `(code) => node`. @tr Önizlemenin çalıştırmadığı bir ifadenin gösterdiği: true (`{…}` çipi, varsayılan), false (hiçbir şey) ya da `(code) => node`. */
  expressions?: boolean | ((code: string) => unknown) | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const own = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

/** `<DesignCanvas designer={d} content={<DesignPreview designer={d} components={ui} />} />`. */
export function DesignPreview(props: DesignPreviewProps): Element {
  const d = props.designer;
  const file = (props.file ?? d.file.path).replace(/^\/+/, "");
  const host = h("div", { class: () => cx("m-dzv", val(props.class)) }) as HTMLElement;
  const doc = host.ownerDocument;
  const comp = (name: string): ((p: Record<string, unknown>) => unknown) | null => {
    let x: unknown = props.components;
    for (const part of name.split(".")) x = x && typeof x === "object" && own(x as object, part) ? (x as Record<string, unknown>)[part] : undefined;
    return typeof x === "function" ? (x as (p: Record<string, unknown>) => unknown) : null;
  };
  const chip = (code: string): unknown => {
    const e = props.expressions;
    if (e === false) return null;
    if (typeof e === "function") return e(code);
    return h("span", { class: "m-dzv-expr", title: code }, "{…}");
  };
  const mark = (n: unknown, x: JsxNode): void => {
    const el = n instanceof Element ? n : n instanceof DocumentFragment || Array.isArray(n) ? [...(Array.isArray(n) ? n : n.childNodes)].find((c): c is Element => c instanceof Element) : null;
    el?.setAttribute("data-m-src", `${file}:${x.line}:${x.col}`);
  };
  const propsOf = (x: JsxNode): Record<string, unknown> => {
    const out: Record<string, unknown> = {};
    for (const a of x.attrs) {
      if (!a.name || a.name.startsWith("on")) continue;
      const v = literalOf(a);
      if (v !== undefined) { out[a.name] = v; continue; }
      if (a.value.kind === "expr") { const r = literalValue(a.value.code); if (r.ok) out[a.name] = r.value; }
    }
    return out;
  };
  const draw = (x: JsxNode): unknown => {
    if (x.kind === "text") return doc.createTextNode(x.text);
    if (x.kind === "expr") {
      if (x.comment) return null;
      const r = literalValue(x.text);
      return r.ok && (typeof r.value === "string" || typeof r.value === "number") ? doc.createTextNode(String(r.value)) : chip(x.text);
    }
    const kids = x.children.map(draw).filter((k) => k != null);
    if (x.kind === "fragment") return kids;
    if (/^[a-z]/.test(x.name)) {
      const p = propsOf(x);
      const el = h(x.name, Object.fromEntries(Object.entries(p).filter(([, v]) => typeof v === "string" || typeof v === "number" || typeof v === "boolean")), ...kids) as Element;
      mark(el, x);
      return el;
    }
    const C = comp(x.name);
    if (!C) { const el = h("div", { class: "m-dzv-missing" }, x.name, ...kids); mark(el, x); return el; }
    try {
      const n = h(C as never, propsOf(x), ...kids);
      mark(n, x);
      return n;
    } catch (e) {
      const el = h("div", { class: "m-dzv-missing is-error", title: String((e as Error)?.message ?? e) }, `${x.name} ⚠`);
      mark(el, x);
      return el;
    }
  };
  let dispose: Cleanup | null = null;
  const pick = (jd: JsxDoc): JsxNode | undefined => {
    const want = val(props.root);
    return jd.roots.find((r) => jd.owners.get(r) === (want ?? jd.main)) ?? jd.roots[0];
  };
  effect(() => {
    const jd = d.doc(), r = pick(jd);
    untrack(() => {
      dispose?.();
      host.replaceChildren();
      if (!r) return;
      createRoot((off) => {
        dispose = off;
        const n = draw(r);
        if (n instanceof Node) host.append(n);
        else if (Array.isArray(n)) host.append(...n.filter((k): k is Node => k instanceof Node));
      });
    });
  });
  onCleanup(() => dispose?.());
  return host;
}
