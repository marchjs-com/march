// UiDesigner's screen: palette and layers | the page as the canvas | the inspector. Loaded on first use (the
// component's entry holds only the model and this lazy shell: index.ts).
import { signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import type { DesignFile } from "../../../designer/doc.ts";
import type { PaletteItem, PropInfo } from "../../../designer/props.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { createDesigner, type Designer } from "./designer.ts";
import { DesignPalette } from "./palette.ts";
import { DesignCanvas, type DesignDevice } from "./canvas.ts";
import { DesignLayers } from "./layers.ts";
import { DesignInspector } from "./inspector.ts";

export interface UiDesignerProps {
  /** A designer made with createDesigner (share it with your own panels), or give `file` (and `palette`, `props`). @tr createDesigner ile yapılmış bir tasarımcı (kendi panellerinle paylaş) ya da `file` (ve `palette`, `props`) ver. */
  designer?: Designer | undefined;
  /** The .tsx file: `{ path, text, set }` (without `set`: read-only). @tr .tsx dosyası: `{ path, text, set }` (`set` yoksa salt okunur). */
  file?: DesignFile | undefined;
  /** Components and sections to drop. @tr Bırakılabilecek bileşenler ve bölümler. */
  palette?: MaybeFn<readonly PaletteItem[] | undefined>;
  /** A component's props for the inspector (propsFromTable over its docs table). @tr Denetçi için bir bileşenin özellikleri (belge tablosundan propsFromTable). */
  props?: ((name: string) => readonly PropInfo[] | Promise<readonly PropInfo[]>) | undefined;
  /** The page, built with source marks (an iframe of the app, or an element). @tr Kaynak işaretleriyle derlenmiş sayfa (uygulamanın iframe'i ya da bir öğe). */
  content: Element | null;
  /** The category titles of the palette by id, in order. @tr Paletin kategori başlıkları, kimliğe göre, sıralı. */
  categories?: Readonly<Record<string, string>> | undefined;
  /** Device widths of the canvas (false hides the picker). @tr Tuvalin cihaz genişlikleri (false seçiciyi gizler). */
  devices?: readonly DesignDevice[] | false | undefined;
  /** The left side: palette and layers (default true). @tr Sol taraf: palet ve katmanlar (varsayılan true). */
  side?: MaybeFn<boolean | undefined>;
  /** The inspector on the right (default true). @tr Sağdaki denetçi (varsayılan true). */
  inspector?: MaybeFn<boolean | undefined>;
  /** Motion of the canvas outlines and the palette's drag (default true). @tr Tuval çerçevelerinin ve paletin sürüklemesinin hareketi (varsayılan true). */
  motion?: boolean | undefined;
  /** Own texts of the side tabs. @tr Yan sekmelerin kendi metinleri. */
  labels?: { components?: string; layers?: string } | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

/** `<UiDesigner file={{ path: "src/main.tsx", text: $code, set: (t) => $code = t }} palette={items} content={frame} />`. */
export function UiDesigner(props: UiDesignerProps): Element {
  const d = props.designer ?? createDesigner({ file: props.file ?? { path: "App.tsx", text: () => "" }, palette: props.palette, props: props.props });
  const side = signal<"palette" | "layers">("palette");
  return h("div", { class: () => cx("m-uid", val(props.side) === false && "is-no-side", val(props.inspector) === false && "is-no-inspector", val(props.class)) },
    () => (val(props.side) === false ? null : h("aside", { class: "m-uid-side" },
      h(Segmented, { size: "sm" as const, class: "m-uid-tabs", "aria-label": t`Side panel`, value: side, onChange: (v: unknown) => side.set(v as "palette"), options: [
        { value: "palette", label: props.labels?.components ?? t`Components` }, { value: "layers", label: props.labels?.layers ?? t`Layers` }] }),
      () => (side() === "palette" ? h(DesignPalette, { designer: d, categories: props.categories, motion: props.motion }) : h(DesignLayers, { designer: d })))),
    h(DesignCanvas, { designer: d, content: props.content, devices: props.devices, motion: props.motion }),
    () => (val(props.inspector) === false ? null : h("aside", { class: "m-uid-insp" }, h(DesignInspector, { designer: d }))),
  );
}
