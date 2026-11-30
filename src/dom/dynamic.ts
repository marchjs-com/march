// <Dynamic>: a component chosen at runtime (its own module: see dom/flow.ts).
import { read, untrack } from "../core/reactive.ts";
import { h, type Component } from "./h.ts";
import type { MaybeFn } from "./val.ts";

export type DynamicProps = {
  /** The component (or tag name) to render; null, undefined or false renders nothing. @tr Gösterilecek bileşen (ya da etiket adı); null, undefined veya false hiçbir şey göstermez. */
  component: MaybeFn<string | Component<never> | null | undefined | false>;
} & Record<string, unknown>;
/** Render a component chosen at runtime: `<Dynamic component={X} {...props} />`. */
export function Dynamic(props: DynamicProps): () => unknown {
  return () => {
    const C = read(props.component);
    if (!C) return null;
    if (typeof C === "string") { const rest: Record<string, unknown> = { ...props }; delete rest["component"]; return untrack(() => h(C, rest)); }
    // a component gets the live props as getters: a forwarded prop's change does not create it again
    const rest: Record<string, unknown> = {};
    for (const k of Object.keys(props)) if (k !== "component") Object.defineProperty(rest, k, Object.getOwnPropertyDescriptor(props, k)!);
    return untrack(() => h(C as Component<Record<string, unknown>>, rest));
  };
}
