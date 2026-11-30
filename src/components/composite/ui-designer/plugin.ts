// designModePlugin (march/designer): "Tasarım modu" as a march/app-ui plugin. Any AppUI layout adds it like
// codeEditorPlugin: it brings a panel (the design screen: palette and layers | the compiled page itself as the canvas
// | Özellikler), a command to open it (the palette finds "Tasarım modu"; Ctrl+Shift+D) and a "design" service. The
// host says which file is designed, gives the element that holds its running page (the same build and theme as its
// preview) and rebuilds after an edit; every design action is a clean edit of that file, and code edits flow back.
import { signal, computed, untrack, effect, type Accessor } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { definePlugin, type AppPlugin, type AppFile } from "../app-ui/kit.ts";
import type { DockApi, DockTree } from "../dock-layout/index.ts";
import type { PaletteItem, PropInfo } from "../../../designer/props.ts";
import { Select } from "../../../forms/inputs.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { Button } from "../../actions/button/index.ts";
import { x as closeIcon } from "../../../icons/glyphs/x.ts";
import { layers as designIcon } from "../../../icons/glyphs/layers.ts";
import { createDesigner, type Designer } from "./designer.ts";
import { UiDesigner } from "./index.ts";
import type { DesignDevice } from "./canvas.ts";

export interface DesignModeOptions {
  /** The file designed now (usually the editor's active .tsx), or null. */
  file: () => AppFile | null;
  /** Other files that can be designed (a picker in the screen's bar); choosing one calls `pick`. */
  files?: (() => readonly string[]) | undefined;
  pick?: ((path: string) => void) | undefined;
  /** The element holding the running page: the compiled app with source marks (an iframe, or a box with one). It
   *  is asked for when the screen shows; give the same build and theme as the preview. */
  page: () => Element | null;
  /** The project's other code files (src/data/*.ts…): a nav link, a footer link or a pricing row drawn from their
   *  arrays is selected by its text on the page and edited in its own file. */
  dataFiles?: (() => readonly AppFile[]) | undefined;
  /** Components and sections of the palette; a component's props for Özellikler. */
  palette?: (() => readonly PaletteItem[]) | readonly PaletteItem[] | undefined;
  props?: ((name: string) => readonly PropInfo[] | Promise<readonly PropInfo[]>) | undefined;
  categories?: Readonly<Record<string, string>> | undefined;
  devices?: readonly DesignDevice[] | false | undefined;
  /** After a design edit (the host rebuilds the page from the typed text). */
  onEdit?: ((file: AppFile) => void) | undefined;
  /** "Show in code": open the file at a line. */
  reveal?: ((path: string, line: number) => void) | undefined;
  /** The layout's dock: entering saves its arrangement and shows the screen full width; leaving (the exit button,
   *  the toggle, Escape with nothing selected, closing the tab) puts back exactly what was there: the groups, their
   *  sizes, the tabs in front, the open editors. */
  dock?: (() => DockApi | null | undefined) | undefined;
  /** Called after entering / leaving (the host's own toggle state, a toolbar button's pressed look). */
  show?: ((panelId: string) => void) | undefined;
  hide?: ((panelId: string) => void) | undefined;
  /** The panel id (default "design"), its title (default "Tasarım modu"). */
  id?: string | undefined;
  title?: string | undefined;
  /** Favorites key (localStorage). */
  storageKey?: string | undefined;
}
/** What the "design" service gives other plugins. */
export interface DesignModeService {
  open(): void;
  close(): void;
  toggle(): void;
  /** Design mode is on. */
  active: Accessor<boolean>;
  /** The designer of the file shown, or null. */
  designer: Accessor<Designer | null>;
}

/** `<AppUI plugins={[codeEditorPlugin(), designModePlugin({ file, page, palette, props })]} …>` */
export function designModePlugin(o: DesignModeOptions): AppPlugin {
  const id = o.id ?? "design";
  return definePlugin({
    id: "march.design-mode",
    title: o.title ?? "Tasarım modu",
    activate(ctx) {
      // one designer per file, kept while the plugin lives (selection and undo survive switching files)
      const designers = new Map<string, Designer>();
      const current = computed((): Designer | null => {
        const f = o.file();
        if (!f || !/\.[jt]sx$/.test(f.path)) return null;
        let d = designers.get(f.path);
        if (!d) {
          d = untrack(() => createDesigner({ file: { path: f.path, text: f.text, set: f.set }, palette: o.palette, props: o.props, storageKey: o.storageKey,
            dataFiles: () => (o.dataFiles?.() ?? []).filter((x) => x.path !== f.path).map((x) => ({ path: x.path, text: x.text, set: x.set })) }));
          designers.set(f.path, d);
        }
        return d;
      });
      // entering keeps the arrangement as it was (a copy: the dock's tree is replaced, never changed); leaving puts it
      // back as a whole, so no group stays collapsed and the design tab is gone
      const active = signal(false);
      let saved: unknown = null;
      const svc: DesignModeService = {
        open() {
          if (untrack(active)) return;
          const dk = o.dock?.();
          const L = dk?.layout();
          saved = L ? JSON.parse(JSON.stringify(L)) : null;
          active.set(true);
          dk?.open(id);
          dk?.focusMode(id);
          o.show?.(id);
        },
        close() {
          if (!untrack(active)) return;
          active.set(false);
          const dk = o.dock?.();
          dk?.unfocus();
          if (dk && saved) dk.load(saved as DockTree);
          saved = null;
          o.hide?.(id);
        },
        toggle() { if (untrack(active)) svc.close(); else svc.open(); },
        active,
        designer: current,
      };
      ctx.provide("design", svc);
      ctx.command({ id: "design.open", title: o.title ?? "Tasarım modu", shortcut: "mod+shift+d", group: "MarchIDE", keywords: "design tasarım sürükle bırak", run: () => svc.toggle() });
      ctx.panel({ id, title: o.title ?? "Tasarım modu", icon: designIcon, closable: true, content: () => DesignScreen({ o, current, svc, id }) });
    },
  });
}

function DesignScreen(p: { o: DesignModeOptions; current: Accessor<Designer | null>; svc: DesignModeService; id: string }): Element {
  const { o, current } = p;
  // an edit of the designed file: the host builds the page again (typing in the code editor does it on its own)
  let seen = "", timer: ReturnType<typeof setTimeout> | undefined;
  effect(() => {
    const d = current();
    if (!d) return;
    const text = d.file.text();
    untrack(() => {
      if (text === seen) return;
      const first = !seen; seen = text;
      if (first) return;
      clearTimeout(timer);
      timer = setTimeout(() => { const f = o.file(); if (f) o.onEdit?.(f); }, 200);
    });
  });
  effect(() => {
    const d = current(), x = d?.reveal();
    if (!d || !x) return;
    untrack(() => { d.reveal.set(null); o.reveal?.(d.file.path, x.line); });
  });
  const chosen = signal("");
  // Escape with nothing selected leaves design mode (with a selection it selects the parent first: the canvas's key)
  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    const d = untrack(current);
    if (d && untrack(d.selected).length) return;
    e.preventDefault(); p.svc.close();
  };
  return h("div", { class: "m-dzm", onKeydown: onKey },
    h("div", { class: "m-dzm-bar" },
      h("strong", { class: "m-dzm-title" }, o.title ?? t`Design mode`),
      () => {
        const list = o.files?.() ?? [], f = o.file();
        if (!list.length) return f ? h("code", { class: "m-dzm-file" }, f.path.replace(/^\/+/, "")) : null;
        chosen.set(f?.path ?? "");
        return h(Select, { size: "sm", "aria-label": t`File to design`, value: chosen, options: list.map((x) => ({ value: x, label: x.replace(/^\/+/, "") })), onChange: (v: unknown) => o.pick?.(String(v)) });
      },
      h("span", { class: "m-dzm-fill" }),
      h(Button, { size: "sm", variant: "secondary", icon: closeIcon, title: t`Back to the code and the preview (Esc, Ctrl+Shift+D)`, onClick: () => p.svc.close() }, t`Leave design`)),
    h("div", { class: "m-dzm-body" }, () => {
      const d = current();
      if (!d) return h(Empty, { size: "sm", title: t`Open a .tsx file to design its page.` });
      return untrack(() => h(UiDesigner, { designer: d, content: o.page(), categories: o.categories, devices: o.devices }));
    }),
  );
}
