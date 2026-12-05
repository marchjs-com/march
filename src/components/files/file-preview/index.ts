// FilePreview (march/files): a look inside any file without leaving the page. It reads the kind from the name and type
// (kinds.ts) and draws it the right way: pictures, video and sound (Media), text and code with colours (CodeView), JSON
// as a tree (JsonView), CSV / TSV as a table of the first rows, a .zip as its contents (ZipViewer, a lazy part), a font
// as type samples, a PDF as a card that opens it; anything else as its first bytes in hex. Your own previewers come
// first (`previewers`), so a .gpx or a .glb can get its own view.
//
// READ prop file, previewers, header, maxText, rows, labels, onDownload
// STATE data (bytes / text / object URL), error, loading
// DERIVE kind (fileKind), lang (codeLang)
// REACT file → read it (Blob.text / arrayBuffer, or fetch for an address), revoke the object URL on change / cleanup
// COMPOSE Media, CodeView, JsonView, Button, Spinner, Empty, ZipViewer (lazy)
// LOAD lazily ZipViewer (only for archives)
// FORMAT bytes
// TRANSLATE every text (labels)
import "./file-preview.css";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { applyPipe } from "../../../core/pipes.ts";
import { svgIcon } from "../../../icons/svg.ts";
import { download as downloadIcon } from "../../../icons/glyphs/download.ts";
import { externalLink } from "../../../icons/glyphs/externalLink.ts";
import { Media } from "../../media/media/index.ts";
import { CodeView } from "../../typography/code-view/index.ts";
import { JsonView } from "../../data/json-view/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { fileKind, kindIcon, codeLang, extOf, type FileKind } from "../kinds.ts";
import tr from "./tr.ts";

messages("tr", tr);

export { fileKind, kindIcon, codeLang, extOf, type FileKind };

/** A file to preview: a File / Blob (with a name), or a description with an address, text or bytes. @tr Önizlenecek dosya: bir File / Blob (adıyla) ya da adresi, metni veya baytlarıyla bir tanım. */
export type PreviewSource = File | (Blob & { name?: string }) | {
  name: string;
  type?: string | undefined;
  /** Where it can be read (same origin, or one your CSP allows). */
  url?: string | undefined;
  size?: number | undefined;
  text?: string | undefined;
  bytes?: Uint8Array | ArrayBuffer | undefined;
};

/** What a previewer gets besides the file: its kind, a readable address, and its bytes / text on demand. @tr Bir önizleyicinin dosya dışında aldıkları: türü, okunabilir adresi ve istenince baytları / metni. */
export interface PreviewContext { kind: FileKind; name: string; url: () => string | null; bytes: () => Promise<Uint8Array>; text: () => Promise<string> }

/** An own view for some files: `match` picks them, `render` draws them (may be async). @tr Bazı dosyalar için kendi görünümün: `match` seçer, `render` çizer (async olabilir). */
export interface Previewer { match: (file: PreviewSource, kind: FileKind) => boolean; render: (file: PreviewSource, ctx: PreviewContext) => unknown }

/** Own texts. @tr Kendi metinler. */
export interface FilePreviewLabels {
  download?: string | undefined;
  open?: string | undefined;
  loading?: string | undefined;
  failed?: string | undefined;
  empty?: string | undefined;
  /** Shown over a text cut at `maxText`. */
  cut?: ((shown: string, total: string) => string) | undefined;
  /** Under a table cut at `rows`. */
  more?: ((rows: number) => string) | undefined;
  /** Under the hex view of an unknown file. */
  binary?: string | undefined;
  /** The type sample of a font. */
  sample?: string | undefined;
}

export interface FilePreviewProps {
  /** The file. @tr Dosya. */
  file: MaybeFn<PreviewSource | null | undefined>;
  /** Own views, tried before the built-in ones. @tr Yerleşiklerden önce denenen kendi görünümlerin. */
  previewers?: readonly Previewer[] | undefined;
  /** The name, size and type with Download above the view (default true). @tr Görünümün üstünde ad, boyut ve tür ile İndir (varsayılan true). */
  header?: boolean | undefined;
  /** Bytes of text shown at most (default 256 KB). @tr En çok gösterilen metin baytı (varsayılan 256 KB). */
  maxText?: number | undefined;
  /** Rows of a CSV / TSV table (default 100). @tr CSV / TSV tablosunun satır sayısı (varsayılan 100). */
  rows?: number | undefined;
  /** Called by Download instead of saving the file (a tracked download, a signed address). @tr İndir düğmesi dosyayı kaydetmek yerine bunu çağırır (izlenen indirme, imzalı adres). */
  onDownload?: Handler<[file: PreviewSource]> | undefined;
  /** false: no Download button. @tr false: İndir düğmesi yok. */
  download?: boolean | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: FilePreviewLabels | undefined;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const isBlob = (f: unknown): f is Blob => typeof Blob !== "undefined" && f instanceof Blob;
const nameOf = (f: PreviewSource): string => (f as { name?: string }).name ?? "file";
const typeOf = (f: PreviewSource): string => (f as { type?: string }).type ?? "";
const sizeOf = (f: PreviewSource): number | undefined => (isBlob(f) ? f.size : (f as { size?: number }).size ?? (f as { text?: string }).text?.length ?? ((f as { bytes?: { byteLength: number } }).bytes?.byteLength));

/** The bytes of a preview source. @tr Bir önizleme kaynağının baytları. */
export async function sourceBytes(f: PreviewSource): Promise<Uint8Array> {
  if (isBlob(f)) return new Uint8Array(await f.arrayBuffer());
  const o = f as { text?: string; bytes?: Uint8Array | ArrayBuffer; url?: string };
  if (o.bytes) return o.bytes instanceof Uint8Array ? o.bytes : new Uint8Array(o.bytes);
  if (o.text != null) return new TextEncoder().encode(o.text);
  if (o.url) { const r = await fetch(o.url); if (!r.ok) throw new Error(String(r.status)); return new Uint8Array(await r.arrayBuffer()); }
  return new Uint8Array(0);
}

/** Splits CSV / TSV text into rows of cells (quotes, doubled quotes and line breaks inside quotes). @tr CSV / TSV metnini hücre satırlarına böler (tırnaklar, çift tırnak, tırnak içinde satır sonu). */
export function splitCsv(text: string, sep = text.includes("\t") && !text.split("\n")[0]?.includes(",") ? "\t" : ",", limit = Infinity): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length && rows.length < limit; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if ((cell || row.length) && rows.length < limit) { row.push(cell); rows.push(row); }
  return rows;
}

const hexDump = (b: Uint8Array): string => {
  const out: string[] = [];
  for (let i = 0; i < b.length; i += 16) {
    const part = b.subarray(i, i + 16);
    const hex = Array.from(part, (x) => x.toString(16).padStart(2, "0")).join(" ");
    out.push(`${i.toString(16).padStart(6, "0")}  ${hex.padEnd(47)}  ${Array.from(part, (x) => (x >= 32 && x < 127 ? String.fromCharCode(x) : ".")).join("")}`);
  }
  return out.join("\n");
};

let fontSeq = 0;

/** `<FilePreview file={$picked} />`, `<FilePreview file={{ name: "notes.md", text }} previewers={[gpxView]} />` */
export function FilePreview(props: FilePreviewProps): Element {
  const L = (): FilePreviewLabels => props.labels ?? {};
  const view = signal<unknown>(null), busy = signal(false);

  effect(() => {
    const f = val(props.file);
    if (!f) { view.set(h(Empty, { size: "sm", title: L().empty ?? t`No file` })); return; }
    const name = nameOf(f), kind = fileKind({ name, type: typeOf(f) });
    let url: string | null = null, gone = false;
    const own = (f as { url?: string }).url;
    const urlOf = (): string | null => {
      if (url) return url;
      if (own) return own;
      if (isBlob(f) && typeof URL.createObjectURL === "function") return (url = URL.createObjectURL(f));
      return null;
    };
    let face: FontFace | null = null;
    onCleanup(() => { gone = true; if (url) URL.revokeObjectURL?.(url); if (face) (globalThis.document.fonts as unknown as { delete(f: FontFace): void }).delete(face); });
    const ctx: PreviewContext = { kind, name, url: urlOf, bytes: () => sourceBytes(f), text: async () => new TextDecoder().decode(await sourceBytes(f)) };
    const fail = (e: unknown): void => { if (!gone) view.set(h(Empty, { size: "sm", title: L().failed ?? t`This file could not be read`, children: String((e as Error)?.message ?? "") })); };
    const show = (p: unknown): void => { Promise.resolve(p).then((node) => { if (!gone) view.set(node); }, fail).finally(() => { if (!gone) busy.set(false); }); };
    busy.set(true);
    const mine = props.previewers?.find((p) => p.match(f, kind));
    untrack(() => {
      if (mine) return show(mine.render(f, ctx));
      switch (kind) {
        case "image": case "video": case "audio":
          return show(h(Media, { class: "m-fp-media", src: urlOf(), kind, alt: name, controls: true }));
        case "pdf":
          return show(h("div", { class: "m-fp-card" }, svgIcon(kindIcon(kind), "m-svg m-fp-big"), h("p", null, name),
            urlOf() ? h(Button, { href: urlOf() as never, target: "_blank", rel: "noopener", icon: externalLink, variant: "primary" }, L().open ?? t`Open`) : null));
        case "archive":
          return show(Promise.all([import("../zip-viewer/index.ts"), ctx.bytes()]).then(([m, b]) => h(m.ZipViewer, { src: b, name })));
        case "font":
          return show(ctx.bytes().then(async (b) => {
            const family = `m-fp-font-${++fontSeq}`;
            face = new FontFace(family, b as BufferSource);
            await face.load();
            (globalThis.document.fonts as unknown as { add(f: FontFace): void }).add(face);
            const sample = L().sample ?? t`The quick brown fox jumps over the lazy dog`;
            return h("div", { class: "m-fp-font", style: { fontFamily: family } },
              h("p", { class: "m-fp-font-big" }, "Aa Bb Cc Çç Ğğ İı Öö Şş Üü"),
              ...[32, 24, 18, 14].map((px) => h("p", { style: { fontSize: `${px}px` } }, sample)),
              h("p", { class: "m-fp-font-digits" }, "0123456789 ?!&@#%€₺"));
          }));
        case "other":
          return show(ctx.bytes().then((b) => h("div", { class: "m-fp-hex" },
            h(CodeView, { code: hexDump(b.subarray(0, 512)), lang: "text", copy: false, label: L().binary ?? t`First bytes (hex)` }),
            h("p", { class: "m-fp-note" }, L().binary ?? t`First bytes (hex)`))));
        default: {
          const max = props.maxText ?? 262_144;
          return show(ctx.bytes().then((b) => {
            const whole = b.byteLength, text = new TextDecoder().decode(b.subarray(0, max));
            const cut = whole > max ? h("p", { class: "m-fp-note" }, L().cut?.(applyPipe("bytes", max), applyPipe("bytes", whole)) ?? t`Showing the first ${applyPipe("bytes", max)} of ${applyPipe("bytes", whole)}`) : null;
            if (kind === "json") { try { return h("div", { class: "m-fp-json" }, h(JsonView, { value: JSON.parse(text), open: 2 }), cut); } catch { /* not valid: show it as text */ } }
            if (kind === "csv") {
              const limit = props.rows ?? 100, rows = splitCsv(text, extOf(name) === "tsv" ? "\t" : undefined, limit + 1);
              const head = rows[0] ?? [], body = rows.slice(1, limit + 1), cols = Math.max(1, ...rows.map((r) => r.length));
              return h("div", { class: "m-fp-table-wrap" },
                h("div", { class: "m-fp-table", role: "table", "aria-label": name, style: { "--m-fp-cols": String(cols) } },
                  h("div", { class: "m-fp-row m-fp-th", role: "row" }, ...head.map((c) => h("span", { role: "columnheader" }, c))),
                  ...body.map((r) => h("div", { class: "m-fp-row", role: "row" }, ...Array.from({ length: cols }, (_, i) => h("span", { role: "cell" }, r[i] ?? ""))))),
                rows.length > limit ? h("p", { class: "m-fp-note" }, L().more?.(limit) ?? t`The first ${limit} rows`) : null, cut);
            }
            return h("div", { class: "m-fp-text" }, h(CodeView, { code: text, lang: kind === "text" && extOf(name) !== "md" ? "text" : codeLang(name), lineNumbers: true, wrap: kind === "text", label: name }), cut);
          }));
        }
      }
    });
  });

  const save = (): void => {
    const f = untrack(() => val(props.file));
    if (!f) return;
    if (props.onDownload) { props.onDownload(f); return; }
    void (async () => {
      const blob = isBlob(f) ? f : new Blob([(await sourceBytes(f)) as BlobPart], { type: typeOf(f) });
      const a = h("a", { href: URL.createObjectURL(blob), download: nameOf(f) }) as HTMLAnchorElement;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    })();
  };

  const head = props.header === false ? null : (): unknown => {
    const f = val(props.file);
    if (!f) return null;
    const name = nameOf(f), kind = fileKind({ name, type: typeOf(f) }), size = sizeOf(f);
    return h("div", { class: "m-fp-head" },
      h("span", { class: cx("m-fp-kind", `is-${kind}`), "aria-hidden": "true" }, svgIcon(kindIcon(kind), "m-svg")),
      h("div", { class: "m-fp-title" }, h("strong", { class: "m-fp-name", title: name }, name),
        h("span", { class: "m-fp-meta" }, [size != null ? applyPipe("bytes", size) : null, typeOf(f) || extOf(name).toUpperCase() || null].filter(Boolean).join(" · "))),
      props.download === false ? null : h(Button, { size: "sm", variant: "ghost", icon: downloadIcon, onClick: save }, L().download ?? t`Download`));
  };

  return h("div", { class: () => cx("m-fp", busy() && "is-busy", val(props.class)), "aria-busy": () => String(busy()) },
    head,
    h("div", { class: "m-fp-view" }, () => (busy() ? h("div", { class: "m-fp-wait" }, h(Spinner, { label: L().loading ?? t`Opening the file…` })) : view()))) as Element;
}
