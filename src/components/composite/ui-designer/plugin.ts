// designModePlugin (march/designer): "Tasarım modu" as a march/app-ui plugin. Any AppUI layout adds it like
// codeEditorPlugin: it brings a panel (the design screen: palette and layers | the compiled page itself as the canvas
// | Özellikler), a command to open it (the palette finds "Tasarım modu"; Ctrl+Shift+D) and a "design" service. The
// host says which file is designed, gives the element that holds its running page (the same build and theme as its
// preview) and rebuilds after an edit; every design action is a clean edit of that file, and code edits flow back.
import { signal, computed, untrack, effect, type Accessor } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { definePlugin, type AppPlugin, type AppFile } from "../app-ui/kit.ts";
import type { PaletteItem, PropInfo } from "../../../designer/props.ts";
import { Select } from "../../../forms/inputs.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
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
  /** Components and sections of the palette; a component's props for Özellikler. */
  palette?: (() => readonly PaletteItem[]) | readonly PaletteItem[] | undefined;
  props?: ((name: string) => readonly PropInfo[] | Promise<readonly PropInfo[]>) | undefined;
  categories?: Readonly<Record<string, string>> | undefined;
  devices?: readonly DesignDevice[] | false | undefined;
  /** After a design edit (the host rebuilds the page from the typed text). */
  onEdit?: ((file: AppFile) => void) | undefined;
  /** "Show in code": open the file at a line. */
  reveal?: ((path: string, line: number) => void) | undefined;
  /** Bring the panel up (the layout makes it full width); default: nothing (the dock shows it). */
  show?: ((panelId: string) => void) | undefined;
  /** Close the screen (the layout goes back to its arrangement). */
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
          d = untrack(() => createDesigner({ file: { path: f.path, text: f.text, set: f.set }, palette: o.palette, props: o.props, storageKey: o.storageKey }));
          designers.set(f.path, d);
        }
        return d;
      });
      const svc: DesignModeService = {
        open: () => o.show?.(id),
        close: () => o.hide?.(id),
        designer: current,
      };
      ctx.provide("design", svc);
      ctx.command({ id: "design.open", title: o.title ?? "Tasarım modu", shortcut: "mod+shift+d", group: "MarchIDE", keywords: "design tasarım sürükle bırak", run: () => svc.open() });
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
  return h("div", { class: "m-dzm" },
    h("div", { class: "m-dzm-bar" },
      h("strong", { class: "m-dzm-title" }, o.title ?? t`Design mode`),
      () => {
        const list = o.files?.() ?? [], f = o.file();
        if (!list.length) return f ? h("code", { class: "m-dzm-file" }, f.path.replace(/^\/+/, "")) : null;
        chosen.set(f?.path ?? "");
        return h(Select, { size: "sm", "aria-label": t`File to design`, value: chosen, options: list.map((x) => ({ value: x, label: x.replace(/^\/+/, "") })), onChange: (v: unknown) => o.pick?.(String(v)) });
      },
      h("span", { class: "m-dzm-fill" }),
      o.hide ? h(IconButton, { icon: closeIcon, size: "sm", variant: "ghost", label: t`Close design mode`, onClick: () => p.svc.close() }) : null),
    h("div", { class: "m-dzm-body" }, () => {
      const d = current();
      if (!d) return h(Empty, { size: "sm", title: t`Open a .tsx file to design its page.` });
      return untrack(() => h(UiDesigner, { designer: d, content: o.page(), categories: o.categories, devices: o.devices }));
    }),
  );
}
