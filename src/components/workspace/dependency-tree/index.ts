// DependencyTree (march/workspace): what a package (or a task, a service) depends on, as an indented tree with guide
// lines on TreeView (virtual, keyboard, search highlight). Each row shows the name, the version and a status (ok,
// outdated, vulnerable, missing, dev or your own); a package met again is marked "deduped" and not repeated (its
// button jumps to the first one), a package that depends on itself through others is flagged "cycle". A summary counts
// packages, repeats, cycles and statuses; the filter keeps the path to every hit; choosing a row shows its path from
// the root ("why is this here?"); expand and collapse all.
import "./dependency-tree.css";
import { signal, computed } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { TreeView, type TreeViewNode, type TreeViewApi } from "../../data/tree-view/index.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { StatusDot, type StatusDotTone } from "../../feedback/status-dot/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Breadcrumbs } from "../../navigation/breadcrumbs/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One dependency. */
export interface Dependency {
  name: string;
  version?: string | undefined;
  /** "ok", "outdated", "vulnerable", "missing", "dev", or a key of your own `statuses`. */
  status?: string | undefined;
  /** A short note shown after the version (a range, "peer", a size). */
  note?: string | undefined;
  dependencies?: readonly Dependency[] | undefined;
}

/** How a status looks: its label and the dot's tone. */
export interface DependencyStatus { label: string; tone: StatusDotTone }

/** A row as the app sees it: the dependency and the names from the root down to it. */
export interface DependencyPick { dependency: Dependency; path: string[]; deduped: boolean; cycle: boolean }

/** Own texts. */
export interface DependencyTreeLabels {
  /** The tree's name (default "Dependencies"). */
  tree?: string | undefined;
  filter?: string | undefined;
  expandAll?: string | undefined;
  collapseAll?: string | undefined;
  deduped?: string | undefined;
  cycle?: string | undefined;
  /** The deduped row's button (default "Go to the first one"). */
  goToFirst?: string | undefined;
  /** Summary parts (defaults "12 packages", "4 repeated", "1 cycle"). */
  packages?: ((count: number) => string) | undefined;
  repeats?: ((count: number) => string) | undefined;
  cycles?: ((count: number) => string) | undefined;
  /** The path line's name (default "Path"). */
  path?: string | undefined;
}

export interface DependencyTreeProps {
  /** The root package (or several roots) with their `dependencies`. @tr Kök paket (ya da birkaç kök) ve `dependencies` listeleri. */
  data: MaybeFn<Dependency | readonly Dependency[]>;
  /** Levels open at first (default 1). @tr Başta açık düzey sayısı (varsayılan 1). */
  depth?: number | undefined;
  /** Statuses: label and dot tone per key (merged over the built-in ok, outdated, vulnerable, missing, dev). @tr Durumlar: anahtar başına etiket ve nokta tonu (yerleşik ok, outdated, vulnerable, missing, dev üstüne eklenir). */
  statuses?: Readonly<Record<string, DependencyStatus>> | undefined;
  /** Filter text; with `setFilter` (`bind:filter`) it is controlled. @tr Süzgeç metni; `setFilter` ile (`bind:filter`) denetimli olur. */
  filter?: MaybeFn<string | undefined>;
  /** Writes the filter back (`bind:filter`). @tr Süzgeci geri yazar (`bind:filter`). */
  setFilter?: ((q: string) => void) | undefined;
  /** Called when a row is chosen, with its path from the root. @tr Bir satır seçilince kökten ona giden yolla çağrılır. */
  onSelect?: Handler<[pick: DependencyPick]> | undefined;
  /** The toolbar: filter, expand / collapse all (default true). @tr Araç çubuğu: süzgeç, hepsini aç / kapat (varsayılan true). */
  toolbar?: MaybeFn<boolean | undefined>;
  /** The summary line of counts (default true). @tr Sayıların özet satırı (varsayılan true). */
  summary?: MaybeFn<boolean | undefined>;
  /** Mark repeated packages and leave their children out (default true); false repeats them in full. @tr Tekrarlanan paketleri işaretler ve altlarını atlar (varsayılan true); false olunca tamamen tekrarlar. */
  dedupe?: boolean | undefined;
  /** Height of the tree, px (default 360) or "fill". @tr Ağacın yüksekliği, px (varsayılan 360) ya da "fill". */
  height?: number | "fill" | undefined;
  /** Own row trail (after the name): replaces version, note and status. @tr Kendi satır sonu (adın ardından): sürüm, not ve durumun yerine geçer. */
  meta?: ((dep: Dependency, pick: DependencyPick) => unknown) | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: DependencyTreeLabels | undefined;
  /** Opening and landing animations (default true; reduced motion is honoured). @tr Açılma ve yerine konma animasyonları (varsayılan true; azaltılmış hareket gözetilir). */
  motion?: boolean | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const STATUSES = (): Record<string, DependencyStatus> => ({
  ok: { label: t`up to date`, tone: "success" },
  outdated: { label: t`outdated`, tone: "warn" },
  vulnerable: { label: t`vulnerable`, tone: "danger" },
  missing: { label: t`missing`, tone: "danger" },
  dev: { label: t`dev`, tone: "info" },
});
const idOf = (d: Dependency): string => `${d.name}@${d.version ?? ""}`;

/** `<DependencyTree data={pkg} depth={2} onSelect={(p) => show(p.path)} />` */
export function DependencyTree(props: DependencyTreeProps): Element {
  const L = (): DependencyTreeLabels => props.labels ?? {};
  const own = signal("");
  const query = (): string => (props.setFilter ? val(props.filter) ?? "" : own());
  const setQuery = (q: string): void => { if (props.setFilter) props.setFilter(q); else own.set(q); };
  const status = (k: string | undefined): DependencyStatus | undefined => (k ? props.statuses?.[k] ?? STATUSES()[k] : undefined);
  let api: TreeViewApi | null = null;

  // the rows: ids are positions (a package can show up many times); repeats and cycles are found on the way down
  const built = computed(() => {
    const d = val(props.data), roots = Array.isArray(d) ? (d as readonly Dependency[]) : d ? [d as Dependency] : [];
    const picks = new Map<string, DependencyPick>(), first = new Map<string, string>(), branches: string[] = [], open: string[] = [];
    let repeats = 0, cycles = 0;
    const tally = new Map<string, number>(), unique = new Set<string>();
    const depth0 = props.depth ?? 1;
    const make = (dep: Dependency, id: string, path: string[], seen: readonly string[], level: number): TreeViewNode => {
      const key = idOf(dep), cycle = seen.includes(key), again = !cycle && props.dedupe !== false && first.has(key);
      unique.add(key);
      if (cycle) cycles++; else if (again) repeats++; else first.set(key, id);
      if (dep.status) tally.set(dep.status, (tally.get(dep.status) ?? 0) + 1);
      const pick: DependencyPick = { dependency: dep, path: [...path, dep.name], deduped: again, cycle };
      picks.set(id, pick);
      const kids = cycle || again ? [] : dep.dependencies ?? [];
      if (kids.length) { branches.push(id); if (level < depth0) open.push(id); }
      const st = status(dep.status);
      return {
        id, label: dep.name, data: pick,
        icon: () => h(StatusDot, { class: "m-dep-dot", tone: st?.tone ?? "neutral", size: "sm" }),
        meta: () => (props.meta ? props.meta(dep, pick) : h("span", { class: "m-dep-meta" },
          dep.version ? h("code", { class: "m-dep-ver" }, dep.version) : null,
          dep.note ? h("span", { class: "m-dep-note" }, dep.note) : null,
          st && dep.status !== "ok" ? h("span", { class: cx("m-dep-status", `m-dep-${st.tone}`) }, st.label) : null,
          cycle ? h(Badge, { class: "m-dep-flag", tone: "danger", size: "xs" }, L().cycle ?? t`cycle`) : null,
          again ? h(Button, { class: "m-dep-flag", size: "sm", variant: "link", "aria-label": L().goToFirst ?? t`Go to the first one`, onClick: (e: MouseEvent) => { e.stopPropagation(); const f = first.get(key); if (f) api?.reveal(f, { select: true }); } }, L().deduped ?? t`deduped`) : null)),
        children: kids.length ? kids.map((c, i) => make(c, `${id}/${i}`, pick.path, [...seen, key], level + 1)) : null,
      };
    };
    const nodes = roots.map((r, i) => make(r, String(i), [], [], 0));
    return { nodes, picks, branches, open, repeats, cycles, tally, count: picks.size, unique: unique.size };
  });
  const chosen = signal<string | null>(null);

  const statusLine = (): unknown => {
    const b = built(), parts: unknown[] = [
      h("span", { class: "m-dep-sum-item" }, L().packages?.(b.unique) ?? t`${b.unique} packages`),
    ];
    if (b.repeats) parts.push(h("span", { class: "m-dep-sum-item" }, L().repeats?.(b.repeats) ?? t`${b.repeats} repeated`));
    if (b.cycles) parts.push(h(Badge, { tone: "danger", size: "xs" }, L().cycles?.(b.cycles) ?? t`${b.cycles} cycles`));
    for (const [k, n] of b.tally) { const st = status(k); if (st && k !== "ok") parts.push(h("span", { class: "m-dep-sum-item" }, h(StatusDot, { tone: st.tone, size: "sm" }), ` ${n} ${st.label}`)); }
    return parts;
  };

  return h("div", { class: () => cx("m-dep", val(props.class)) },
    () => (val(props.toolbar) === false ? null : h("div", { class: "m-dep-bar" },
      h(SearchBox, { class: "m-dep-filter", size: "sm", value: query, setValue: setQuery, onInput: setQuery, label: () => L().filter ?? t`Filter packages`, placeholder: () => L().filter ?? t`Filter packages`, debounce: 120 }),
      h(Button, { size: "sm", variant: "ghost", onClick: () => api?.expand(built().branches) }, () => L().expandAll ?? t`Expand all`),
      h(Button, { size: "sm", variant: "ghost", onClick: () => api?.collapseAll() }, () => L().collapseAll ?? t`Collapse all`))),
    () => (val(props.summary) === false ? null : h("p", { class: "m-dep-sum", role: "status" }, statusLine)),
    () => {
      const b = built();
      return h(TreeView, {
        class: "m-dep-tree", nodes: b.nodes, expanded: b.open, search: query, height: props.height ?? 360, animate: props.motion !== false,
        label: () => L().tree ?? t`Dependencies`, icons: true,
        api: (a: TreeViewApi) => { api = a; },
        onSelect: (ids: string[]) => { const p = b.picks.get(ids[0] ?? ""); chosen.set(p ? ids[0] as string : null); if (p) props.onSelect?.(p); },
      });
    },
    // the chosen row's path from the root: each step jumps back to that package
    () => {
      const id = chosen(), p = id ? built().picks.get(id) : undefined;
      if (!id || !p) return null;
      const steps = id.split("/").map((_, i, all) => all.slice(0, i + 1).join("/"));
      return h(Breadcrumbs, { class: "m-dep-path", label: () => L().path ?? t`Path`, collapse: false,
        items: steps.map((sid, i) => ({ id: sid, label: p.path[i] ?? "", onSelect: i < steps.length - 1 ? () => api?.reveal(sid, { select: true }) : undefined })) });
    });
}
