// Island mode: March components inside an app written with another framework (React, Next.js, Vue, Svelte, plain
// pages). An island is a March tree in one element of the host page: its props are live (`update` sets only the props
// that changed, and only what reads them redraws), and `unmount` disposes it with its effects and listeners.
//   mountIsland(Comp, el, props) → { update(props), unmount() }      any host
//   reactIsland(React, Comp)     → a React component (Next.js too)  the host's own React is passed in: no dependency
// A custom element is the other way in (`define` from "march"): `<m-counter start="3">` in any framework's markup.
import { signal, type Signal } from "../core/reactive.ts";
import { _cp, type Component } from "../dom/component.ts";
import { render } from "../dom/render.ts";

/** A mounted island. @tr Bağlanmış bir ada. */
export interface Island<P extends object> {
  /** The host element. @tr Barındıran öğe. */
  readonly el: Element;
  /** Sets the given props (the others keep their values); what reads them redraws. @tr Verilen prop'ları ayarlar (diğerleri değerini korur); onları okuyan yer yeniden çizilir. */
  update(props: Partial<P>): void;
  /** Removes the tree and disposes its effects and listeners. @tr Ağacı kaldırır; efektlerini ve dinleyicilerini temizler. */
  unmount(): void;
}

/**
 * Mount a March component into an element of a page March does not own, with live props.
 * `const i = mountIsland(Chart, el, { data }); i.update({ data: next }); i.unmount();`
 * @tr March'ın sahibi olmadığı bir sayfadaki öğeye canlı prop'larla bir March bileşeni bağlar.
 */
export function mountIsland<P extends object>(Comp: Component<P>, el: Element, props?: P): Island<P> {
  const sigs = new Map<string, Signal<unknown>>();
  const sig = (k: string): Signal<unknown> => { let s = sigs.get(k); if (!s) sigs.set(k, (s = signal<unknown>(undefined))); return s; };
  for (const [k, v] of Object.entries(props ?? {})) sig(k).set(v);
  // the component reads props.x: a live read of that prop's signal (one created on first read for a prop not given yet)
  const live = new Proxy({} as P, {
    get: (_t, k) => (typeof k === "string" ? sig(k)() : undefined),
    has: (_t, k) => typeof k === "string" && sigs.has(k),
    ownKeys: () => [...sigs.keys()],
    getOwnPropertyDescriptor: (_t, k) => (typeof k === "string" && sigs.has(k) ? { enumerable: true, configurable: true, get: sig(k) } : undefined),
  });
  const dispose = render(() => _cp(Comp, live), el);
  return {
    el,
    update(next) { for (const [k, v] of Object.entries(next)) sig(k).set(v); },
    unmount: dispose,
  };
}

/** The parts of React an island needs (the host app's own React is passed in). @tr Adanın React'ten kullandığı parçalar. */
export interface ReactLike {
  createElement(type: string, props: Record<string, unknown> | null): unknown;
  useRef<T>(value: T): { current: T };
  useEffect(effect: () => void | (() => void), deps?: readonly unknown[]): void;
}

/** reactIsland options. @tr reactIsland seçenekleri. */
export interface ReactIslandOptions {
  /** The host element's tag (default "div"). @tr Barındıran öğenin etiketi (varsayılan "div"). */
  tag?: string;
  /** Its class (React's className). @tr Sınıfı (React'in className'i). */
  className?: string;
}

/**
 * A React component that shows a March component (an island): React owns the host element, March what is inside.
 * Props go through live on every React render (children are React's and are not passed). On the server it renders the
 * empty host only (the island mounts in the browser): in Next.js use it from a "use client" file.
 * `const Chart = reactIsland(React, MarchChart); <Chart data={rows} onSelect={setRow} />`
 * @tr Bir March bileşenini gösteren React bileşeni (ada): barındıran öğe React'in, içi March'ın.
 */
export function reactIsland<P extends object>(React: ReactLike, Comp: Component<P>, opts: ReactIslandOptions = {}): (props: P) => unknown {
  return function MarchIsland(props: P): unknown {
    const host = React.useRef<Element | null>(null), island = React.useRef<Island<P> | null>(null);
    const { children: _children, ...rest } = props as P & { children?: unknown };
    React.useEffect(() => {
      island.current = mountIsland(Comp, host.current as Element, rest as P);
      return () => { island.current?.unmount(); island.current = null; };
    }, []);
    React.useEffect(() => { island.current?.update(rest as Partial<P>); });
    return React.createElement(opts.tag ?? "div", { ref: host, className: opts.className, "data-march-island": "" });
  };
}
