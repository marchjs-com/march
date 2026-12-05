// ZipViewer (march/files): what is inside a .zip, without unpacking it anywhere. The central directory gives every
// entry; the folders inside become a FileExplorer (list view: name, size, date) with a path back up, and a summary says
// how many files, how big unpacked and how much the archive saves. Opening a file inflates only that entry (the
// browser's DecompressionStream) and shows it in FilePreview, with a way back and its own download.
//
// READ prop src (bytes / Blob), name, labels
// STATE bytes, entries, error, folder, opened (entry)
// DERIVE items (entries → files and folders, the folders a path implies included), totals
// REACT src → read the bytes, the central directory
// COMPOSE FileExplorer (the listing), FilePreview (an opened entry), Button (back), Spinner, Empty (not a zip)
// FORMAT bytes, percent
// TRANSLATE every text
import "./zip-viewer.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { applyPipe } from "../../../core/pipes.ts";
import { arrowLeft } from "../../../icons/glyphs/arrowLeft.ts";
import { packageBox } from "../../../icons/glyphs/packageBox.ts";
import { svgIcon } from "../../../icons/svg.ts";
import { FileExplorer, type FileItem } from "../file-explorer/index.ts";
import { FilePreview } from "../file-preview/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { zipEntries, zipEntryBytes, type ZipEntry } from "../zip.ts";
import tr from "./tr.ts";

messages("tr", tr);

export { zipEntries, zipEntryBytes, type ZipEntry };

/** Own texts. @tr Kendi metinler. */
export interface ZipViewerLabels {
  summary?: ((files: number, size: string, saved: string) => string) | undefined;
  back?: string | undefined;
  failed?: string | undefined;
  loading?: string | undefined;
}

export interface ZipViewerProps {
  /** The archive: bytes, an ArrayBuffer or a Blob / File. @tr Arşiv: baytlar, bir ArrayBuffer ya da bir Blob / File. */
  src: MaybeFn<Uint8Array | ArrayBuffer | Blob | null | undefined>;
  /** The archive's name, shown at the top of the path (default "Archive"). @tr Arşivin adı, yolun başında gösterilir (varsayılan "Archive"). */
  name?: MaybeFn<string | undefined>;
  /** Open entries in a preview (default true); false: a list only. @tr Girdileri önizlemede açar (varsayılan true); false: yalnız liste. */
  preview?: boolean | undefined;
  /** "list" (default) or "grid". @tr "list" (varsayılan) ya da "grid". */
  view?: MaybeFn<"grid" | "list" | undefined>;
  /** Own texts. @tr Kendi metinler. */
  labels?: ZipViewerLabels | undefined;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

/** The entries as FileExplorer items: one item per file and per folder (also folders only implied by a path). @tr Girdiler FileExplorer öğeleri olarak: her dosya ve klasör için bir öğe (yalnız bir yolun ima ettiği klasörler de). */
export function zipItems(entries: readonly ZipEntry[]): FileItem[] {
  const out = new Map<string, FileItem>();
  const folderOf = (path: string): string | null => { const i = path.lastIndexOf("/"); return i > 0 ? path.slice(0, i) : null; };
  const addFolder = (path: string): void => {
    if (out.has(path)) return;
    const parent = folderOf(path);
    out.set(path, { id: path, name: path.slice(path.lastIndexOf("/") + 1), folder: true, parent });
    if (parent) addFolder(parent);
  };
  for (const e of entries) {
    const path = e.name.replace(/\/+$/, "");
    if (!path || path.startsWith("__MACOSX")) continue;
    if (e.dir) { addFolder(path); continue; }
    const parent = folderOf(path);
    if (parent) addFolder(parent);
    out.set(path, { id: path, name: path.slice(path.lastIndexOf("/") + 1), parent, size: e.size, modified: e.modified });
  }
  return [...out.values()];
}

/** `<ZipViewer src={file} name={file.name} />` */
export function ZipViewer(props: ZipViewerProps): Element {
  const L = (): ZipViewerLabels => props.labels ?? {};
  const bytes = signal<Uint8Array | null>(null), entries = signal<ZipEntry[]>([]), error = signal(""), folder = signal<string | null>(null), opened = signal<ZipEntry | null>(null);
  effect(() => {
    const src = val(props.src);
    bytes.set(null); entries.set([]); error.set(""); folder.set(null); opened.set(null);
    if (!src) return;
    let gone = false;
    void (async () => {
      try {
        const b = src instanceof Uint8Array ? src : src instanceof ArrayBuffer ? new Uint8Array(src) : new Uint8Array(await (src as Blob).arrayBuffer());
        const list = zipEntries(b);
        if (!gone) { bytes.set(b); entries.set(list); }
      } catch { if (!gone) error.set(L().failed ?? t`This is not a zip archive, or it is damaged`); }
    })();
    onCleanup(() => { gone = true; });
  });
  const items = computed(() => zipItems(entries()));
  const totals = computed(() => { let size = 0, packed = 0, files = 0; for (const e of entries()) if (!e.dir) { files++; size += e.size; packed += e.packed; } return { size, packed, files }; });
  const byName = computed(() => new Map(entries().map((e) => [e.name.replace(/\/+$/, ""), e])));

  const summary = (): string => {
    const { files, size, packed } = totals();
    const saved = size ? applyPipe("percent", Math.max(0, 1 - packed / size)) : applyPipe("percent", 0);
    return L().summary?.(files, applyPipe("bytes", size), saved) ?? (files === 1 ? t`1 file, ${applyPipe("bytes", size)} unpacked, ${saved} smaller packed` : t`${files} files, ${applyPipe("bytes", size)} unpacked, ${saved} smaller packed`);
  };
  const list = (): unknown => h(FileExplorer, {
    class: "m-zip-list", items, get folder() { return folder(); }, setFolder: (id: string | null) => folder.set(id), get view() { return val(props.view) ?? "list"; },
    labels: { root: val(props.name) ?? t`Archive`, label: t`Archive contents` },
    onOpen: props.preview === false ? undefined : (f: FileItem) => { const e = byName().get(f.id); if (e) opened.set(e); },
  });
  const preview = (e: ZipEntry): unknown => {
    const name = e.name.slice(e.name.lastIndexOf("/") + 1);
    const file = signal<{ name: string; bytes: Uint8Array } | null>(null);
    const b = untrack(bytes);
    if (b) void zipEntryBytes(b, e).then((x) => file.set({ name, bytes: x }), () => error.set(t`This entry could not be unpacked`));
    return h("div", { class: "m-zip-open" },
      h(Button, { class: "m-zip-back", size: "sm", variant: "ghost", icon: arrowLeft, onClick: () => opened.set(null) }, L().back ?? t`Back to the archive`),
      () => (file() ? h(FilePreview, { file }) : h("div", { class: "m-zip-wait" }, h(Spinner, { label: L().loading ?? t`Unpacking…` }))));
  };
  return h("div", { class: () => cx("m-zip", val(props.class)) },
    h("div", { class: "m-zip-head" }, svgIcon(packageBox, "m-svg m-zip-icon"), h("div", null,
      h("strong", { class: "m-zip-name" }, () => val(props.name) ?? t`Archive`),
      h("p", { class: "m-zip-sum", "aria-live": "polite" }, () => (entries().length ? summary() : "")))),
    () => (error() ? h(Empty, { size: "sm", title: error() })
      : !bytes() ? (val(props.src) ? h("div", { class: "m-zip-wait" }, h(Spinner, { label: L().loading ?? t`Unpacking…` })) : null)
      : opened() ? preview(opened() as ZipEntry) : untrack(list))) as Element;
}
