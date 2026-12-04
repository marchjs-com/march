// BlockNotes (march/office): a block-based notes editor. Folder: src/components/office/block-notes/.
//   <BlockNotes bind:blocks={$page} placeholder="Type '/' for commands" />
// The document is a flat list of blocks (JSON; nesting is `indent`): text, headings 1–3, bulleted / numbered lists,
// to-dos, quotes, callouts, toggles, code (with a language), dividers, images, and your own `types`. Every block has a
// hover gutter: "+" adds a block below, "⋮⋮" drags it (and opens its menu: turn into, duplicate, delete, move). "/"
// opens the command list at the caret (ranked by the shared search: ui/fold rank), Markdown shortcuts work while
// typing ("# ", "- ", "1. ", "[] ", "> ", ">> ", "! ", "```", "---"), a text selection shows the formatting bar
// (FormatToolbar). Escape selects the block; arrows, Shift+arrows, Shift+click select several. Markdown in and out
// through the safe content core; undo through the editor history (managers/undo › undoHistory). Every change moves on
// the motion engine (`play`): blocks rise in, collapse out, glide when reordered (FLIP), toggles unfold, a new type morphs.
import "./block-notes.css";
import { signal, computed, effect, untrack, batch, createRoot, getOwner, onCleanup, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, uid, on, val, later, isRtl, setStyle, clamp, type ClassProp, type Handler } from "../../../core/util.ts";
import { glyph } from "../../../ui/util.ts";
import { locked, keepFocus } from "../../../ui/behave.ts";
import { isMod, undoKeys } from "../../../ui/key-label.ts";
import { model } from "../../../forms/util.ts";
import { rank } from "../../../ui/fold.ts";
import { virtualAnchor } from "../../../ui/popover.ts";
import { lazy } from "../../../dom/lazy.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { reducedMotion } from "../../../motion/engine/prefs.ts";
import { parseHtml, normalizeBlocks, isSafeLink } from "../../../dom/sanitize.ts";
import { markdownNodes } from "../../../dom/markdown.ts";
import { toMarkdown } from "../../../dom/to-markdown.ts";
import { sanitizeNode } from "../../../dom/sanitize.ts";
import { undoHistory, type UndoStack } from "../../../managers/undo/history.ts";
import { orderKey, ordered, listChanges, deepEqual, type Collab } from "../../../collab/index.ts";
import { peerColor } from "../../../ui/format.ts";
import { listNav } from "../../../behaviors/list-nav/index.ts";
import { draggable } from "../../../behaviors/drag/index.ts";
import { dragGhost, type DragGhost } from "../../../behaviors/drag/ghost.ts";
import { dropzone } from "../../../behaviors/dropzone/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Chevron } from "../../actions/chevron/index.ts";
import { Checkbox } from "../../forms/checkbox/index.ts";
import { OptionList, type OptionItem } from "../../forms/option-list/index.ts";
import { TextInput, UrlInput } from "../../forms/text-input/index.ts";
import { Alert } from "../../feedback/alert/index.ts";
import { Popover } from "../../overlays/popover/index.ts";
import { Picture } from "../../media/picture/index.ts";
import { Kbd } from "../../typography/kbd/index.ts";
import { FormatToolbar, formatShortcut, type FormatTool } from "../../composite/format-toolbar/index.ts";
import * as ops from "../../composite/rich-text-editor/ops.ts";
import type { SourceEditorProps } from "../../composite/source-editor/index.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { pilcrow } from "../../../icons/glyphs/pilcrow.ts";
import { heading } from "../../../icons/glyphs/heading.ts";
import { list as listIcon } from "../../../icons/glyphs/list.ts";
import { listOrdered } from "../../../icons/glyphs/listOrdered.ts";
import { checkCircle } from "../../../icons/glyphs/checkCircle.ts";
import { quote } from "../../../icons/glyphs/quote.ts";
import { lightbulb } from "../../../icons/glyphs/lightbulb.ts";
import { chevronRight } from "../../../icons/glyphs/chevronRight.ts";
import { code as codeIcon } from "../../../icons/glyphs/code.ts";
import { minus } from "../../../icons/glyphs/minus.ts";
import { image as imageIcon } from "../../../icons/glyphs/image.ts";
import { copy } from "../../../icons/glyphs/copy.ts";
import { trash } from "../../../icons/glyphs/trash.ts";
import { arrowUp } from "../../../icons/glyphs/arrowUp.ts";
import { arrowDown } from "../../../icons/glyphs/arrowDown.ts";
import { check } from "../../../icons/glyphs/check.ts";
import * as M from "./model.ts";
import type { Block, BlockType, BuiltinType, CalloutTone } from "./model.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { Block, BlockType, BuiltinType, CalloutTone };
export { fromMarkdown as blocksFromMarkdown, toMarkdownDoc as blocksToMarkdown, makeBlock } from "./model.ts";

// the code editor is a part of its own: it loads with the first code block
const SourceEditor = lazy<SourceEditorProps>(() => import("../../composite/source-editor/index.ts"), { pick: "SourceEditor", placeholder: "form" });

/** What a custom block's `render` gets. */
export interface BlockRenderApi {
  /** Change fields of the block (one undo step). */
  update(p: Partial<Block>): void;
  /** The editable text of the block (null when the type has `text: false`): place it in what you draw. */
  text: HTMLElement | null;
  /** The editor is read-only or disabled. */
  readOnly(): boolean;
}
/** A block type of your own, or changes to a built-in one (`false` removes it from the menus). */
export interface BlockTypeDef {
  /** Name in the menus and for screen readers. */
  label?: string | undefined;
  /** Second line in the "/" menu. */
  hint?: string | undefined;
  /** Icon in the menus (an icon of march/icons, an emoji or a node). */
  icon?: unknown;
  /** More words the "/" search finds it by. */
  keywords?: string | undefined;
  /** The Markdown shortcut shown beside it. */
  shortcut?: string | undefined;
  /** It has editable inline text (default true). */
  text?: boolean | undefined;
  /** Draws the block (custom types). */
  render?: ((block: Block, api: BlockRenderApi) => unknown) | undefined;
  /** Its Markdown (default: its text). */
  toMarkdown?: ((block: Block) => string) | undefined;
  /** Fields of a new block of this type. */
  create?: (() => Partial<Block>) | undefined;
}

/** What `motion` animates. */
export type BlockNotesMotionKind = "enter" | "exit" | "move" | "unfold" | "morph" | "check";
/** `true` (default) · `false` / "none" · an easing name ("spring", "expo", "out") · timing · your own function. */
export type BlockNotesMotion = boolean | "none" | (string & {}) | { duration?: number | undefined; easing?: string | undefined; stagger?: number | undefined } | ((el: HTMLElement, kind: BlockNotesMotionKind) => unknown);

/** Texts BlockNotes writes (defaults are translated). */
export interface BlockNotesLabels {
  editor?: string; placeholder?: string; handle?: string; add?: string; commands?: string; noMatches?: string; blockMenu?: string;
  turnInto?: string; tone?: string; duplicate?: string; delete?: string; moveUp?: string; moveDown?: string; done?: string; expand?: string; collapse?: string;
  language?: string; imageUrl?: string; embed?: string; upload?: string; dropImage?: string; caption?: string; formatting?: string; linkAddress?: string; applyLink?: string;
  /** Names of the block types (`{ todo: "Task" }`). */
  types?: Partial<Record<string, string>>;
  /** Names of the callout tones. */
  tones?: Partial<Record<CalloutTone, string>>;
  /** Announcements. */
  moved?: (position: number, count: number) => string; selected?: (count: number) => string; deleted?: (count: number) => string; added?: (type: string) => string; turned?: (type: string) => string;
}

/** The collaborative document BlockNotes edits: `createCollab({ base: { blocks: {} } })`; blocks by id, ordered by `order`. */
export interface NotesDoc { blocks: Record<string, Block & { order?: string | undefined }> }

/** What `api` hands out. */
export interface BlockNotesApi {
  /** Focus a block (default the first) at its end. */
  focus(id?: string): void;
  blocks(): Block[];
  /** The document as Markdown. */
  markdown(): string;
  /** Replace the document with Markdown (one undo step). */
  setMarkdown(md: string): void;
  /** Add a block (a type or fields) after `after` (default: at the end); returns its id. */
  insert(block: BlockType | Partial<Block>, after?: string | null): string;
  /** Remove blocks. */
  remove(ids: string | readonly string[]): void;
  /** Select blocks (block selection, as after Escape). */
  select(ids: readonly string[]): void;
  undo(): void;
  redo(): void;
  history: UndoStack;
}

export interface BlockNotesProps {
  /** The document: a list of blocks (JSON), a signal, or `bind:blocks`. @tr Belge: blok listesi (JSON), bir sinyal ya da `bind:blocks`. */
  blocks?: readonly Block[] | Signal<Block[]> | null | undefined;
  /** Writes the document back (set by `bind:blocks`). @tr Belgeyi geri yazar (`bind:blocks` bunu verir). */
  setBlocks?: ((v: Block[]) => void) | undefined;
  /** Called with the new blocks on every change. @tr Her değişiklikte yeni bloklarla çağrılır. */
  onChange?: Handler<[blocks: Block[]]> | undefined;
  /** Starting content as Markdown when `blocks` is empty. @tr `blocks` boşken Markdown olarak başlangıç içeriği. */
  markdown?: string | undefined;
  /** Read only: text, menus and handles are off; toggles still open. @tr Salt okunur: metin, menüler ve tutamaçlar kapalı; açılır bloklar yine açılır. */
  readonly?: boolean | undefined;
  /** Disabled (dimmed, nothing reacts). @tr Devre dışı (soluk, hiçbir şey tepki vermez). */
  disabled?: boolean | undefined;
  /** Own block types, or changes to built-in ones (`{ image: false }` removes one from the menus). @tr Kendi blok türlerin ya da yerleşik türlerde değişiklik (`{ image: false }` birini menülerden kaldırır). */
  types?: Record<string, BlockTypeDef | false> | undefined;
  /** Placeholder of an empty text block (default "Type '/' for commands"). @tr Boş metin bloğunun yer tutucusu (varsayılan "Komutlar için '/' yazın"). */
  placeholder?: string | undefined;
  /** Markdown shortcuts while typing (default true). @tr Yazarken Markdown kısayolları (varsayılan true). */
  shortcuts?: boolean | undefined;
  /** The "/" command list (default true). @tr "/" komut listesi (varsayılan true). */
  slash?: boolean | undefined;
  /** The formatting bar over selected text: true (default), false, or its tools. @tr Seçili metnin üstündeki biçim çubuğu: true (varsayılan), false ya da araçları. */
  toolbar?: boolean | readonly ("bold" | "italic" | "strike" | "code" | "link" | "|")[] | undefined;
  /** The hover gutter with "+" and the "⋮⋮" drag handle (default true). @tr Fareyle görünen "+" ve "⋮⋮" sürükleme tutamağı (varsayılan true). */
  handles?: boolean | undefined;
  /** Undo history to record into (default: the editor's own). @tr Kaydedilecek geri alma geçmişi (varsayılan: düzenleyicinin kendi geçmişi). */
  history?: UndoStack | undefined;
  /** Write together: a march/collab replica of `{ blocks }`; every edit goes to everyone, others show beside the block they are in. @tr Birlikte yazma: `{ blocks }` belgesinin bir march/collab kopyası; her düzenleme herkese gider, diğerleri bulundukları bloğun yanında görünür. */
  collab?: Collab<NotesDoc> | undefined;
  /** Stores an image file and returns its address; without it images are added by address only. @tr Bir görsel dosyasını saklar ve adresini döndürür; verilmezse görseller yalnız adresle eklenir. */
  upload?: ((file: File) => string | Promise<string>) | undefined;
  /** Animations: true (default), false / "none", an easing name, `{ duration, easing, stagger }` or `(el, kind) => …`. @tr Animasyonlar: true (varsayılan), false / "none", bir yumuşatma adı, `{ duration, easing, stagger }` ya da `(el, kind) => …`. */
  motion?: BlockNotesMotion | undefined;
  /** Receives the editor API once mounted. @tr Takılınca düzenleyici API'sini alır. */
  api?: ((api: BlockNotesApi) => void) | undefined;
  /** Called when the block selection changes (ids). @tr Blok seçimi değişince çağrılır (kimlikler). */
  onSelect?: Handler<[ids: string[]]> | undefined;
  /** Own texts; defaults are the translated ones. @tr Kendi metinlerin; varsayılanlar çevrilmiş olanlar. */
  labels?: BlockNotesLabels | undefined;
  /** Extra classes on the editor (`m-bn`); parts: `m-bn-block`, `m-bn-<type>`, `m-bn-gutter`, `m-bn-handle`, `m-bn-add`, `m-bn-text`, `m-bn-menu`, `m-bn-slash`, `m-bn-format`. @tr Düzenleyiciye (`m-bn`) eklenen sınıflar; parçalar: `m-bn-block`, `m-bn-<tür>`, `m-bn-gutter`, `m-bn-handle`, `m-bn-add`, `m-bn-text`, `m-bn-menu`, `m-bn-slash`, `m-bn-format`. */
  class?: ClassProp;
}

interface TypeEntry { type: string; name: () => string; hint: () => string | undefined; icon: unknown; keywords: string; key?: string | undefined }
const BUILTIN: { type: BuiltinType; name: () => string; icon: unknown; key?: string; words: string }[] = [
  { type: "paragraph", name: () => t`Text`, icon: pilcrow, words: "paragraph plain text" },
  { type: "h1", name: () => t`Heading 1`, icon: heading, key: "#", words: "heading title h1" },
  { type: "h2", name: () => t`Heading 2`, icon: heading, key: "##", words: "heading subtitle h2" },
  { type: "h3", name: () => t`Heading 3`, icon: heading, key: "###", words: "heading h3" },
  { type: "bulleted", name: () => t`Bulleted list`, icon: listIcon, key: "-", words: "bullet list ul" },
  { type: "numbered", name: () => t`Numbered list`, icon: listOrdered, key: "1.", words: "numbered ordered list ol" },
  { type: "todo", name: () => t`To-do`, icon: checkCircle, key: "[]", words: "todo task check box" },
  { type: "quote", name: () => t`Quote`, icon: quote, key: ">", words: "quote citation" },
  { type: "callout", name: () => t`Callout`, icon: lightbulb, key: "!", words: "callout note tip warning" },
  { type: "toggle", name: () => t`Toggle`, icon: chevronRight, key: ">>", words: "toggle collapse fold details" },
  { type: "code", name: () => t`Code`, icon: codeIcon, key: "```", words: "code snippet program" },
  { type: "divider", name: () => t`Divider`, icon: minus, key: "---", words: "divider line separator hr" },
  { type: "image", name: () => t`Image`, icon: imageIcon, words: "image picture photo" },
];
const TONES: CalloutTone[] = ["info", "success", "warn", "danger", "neutral"];
const TONE_NAME: Record<CalloutTone, () => string> = { info: () => t`Info`, success: () => t`Tip`, warn: () => t`Warning`, danger: () => t`Danger`, neutral: () => t`Neutral` };
const MARK_OF: Partial<Record<FormatTool, ops.Mark>> = { bold: "strong", italic: "em", strike: "s", code: "code" };
const BASE: Record<BlockNotesMotionKind, [number, string]> = { enter: [320, "expo"], exit: [200, "out"], move: [300, "expo"], unfold: [280, "expo"], morph: [260, "back"], check: [260, "back"] };
const RISE: Keyframe[] = [{ opacity: 0, transform: "translateY(10px) scale(.98)" }, { opacity: 1, transform: "none" }];

interface View {
  id: string;
  blk: Signal<Block>;
  num: Signal<number>;
  el: HTMLElement;
  ed: HTMLElement | null;
  dispose: () => void;
}
interface Slash { id: string; query: string; typed: boolean }

const serialize = (ed: Element): string => toMarkdown(ed);
const docOf = (): Document => globalThis.document;

/** A block notes editor: `<BlockNotes bind:blocks={$page} />`. The value is a JSON list of blocks. */
export function BlockNotes(props: BlockNotesProps): Element {
  const [get, set] = model<Block[]>(props, [], "blocks");
  const collab = props.collab;
  const history = props.history ?? collab?.history ?? undoHistory();
  const owner = getOwner();
  const id = uid("m-bn");
  const L = (): BlockNotesLabels => props.labels ?? {};
  const ro = (): boolean => locked(props);
  const doc = signal<Block[]>([]);
  const views = new Map<string, View>();
  const selected = signal<string[]>([]);
  const isSel = computed(() => new Set(selected()));
  const slash = signal<Slash | null>(null);
  const slashActive = signal(0);
  const menu = signal<string | null>(null);
  const fmt = signal<string | null>(null);
  const fmtTick = signal(0);
  const linkMode = signal(false);
  const linkText = signal("");
  const live = signal("");
  const roOpen = new Map<string, boolean>();
  const roTick = signal(0);
  let lastOut: unknown = undefined;
  let ready = false, mounted = false;
  let focusId: string | null = null;
  let anchorId: string | null = null;
  let cursorId: string | null = null;
  let fmtSel: ops.Sel | null = null;
  let dragged = false;

  // ------------------------------------------------------------------ types
  const own = (type: string): BlockTypeDef | false | undefined => props.types?.[type];
  const defOf = (type: string): BlockTypeDef | undefined => { const d = own(type); return d === false ? undefined : d; };
  const isBuiltin = (type: string): boolean => BUILTIN.some((b) => b.type === type);
  const textTypes = (): Set<string> => {
    const s = new Set(M.TEXT_TYPES);
    for (const [k, d] of Object.entries(props.types ?? {})) if (d && !isBuiltin(k) && d.text !== false) s.add(k);
    return s;
  };
  const hasText = (type: string): boolean => textTypes().has(type) || type === "image";
  const typeName = (type: string): string => L().types?.[type] ?? defOf(type)?.label ?? BUILTIN.find((b) => b.type === type)?.name() ?? type;
  const entries = (): TypeEntry[] => {
    const out: TypeEntry[] = [];
    for (const b of BUILTIN) {
      if (own(b.type) === false) continue;
      const d = defOf(b.type);
      out.push({ type: b.type, name: () => typeName(b.type), hint: () => d?.hint, icon: d?.icon ?? b.icon, keywords: `${b.words} ${d?.keywords ?? ""}`, key: d?.shortcut ?? b.key });
    }
    for (const [k, d] of Object.entries(props.types ?? {})) {
      if (!d || isBuiltin(k)) continue;
      out.push({ type: k, name: () => typeName(k), hint: () => d.hint, icon: d.icon ?? pilcrow, keywords: d.keywords ?? k, key: d.shortcut });
    }
    return out;
  };
  const isOpen = (b: Block): boolean => (ro() && roOpen.has(b.id) ? roOpen.get(b.id)! : !!b.open);

  // ------------------------------------------------------------------ motion (one engine: play)
  const off = (): boolean => { const m = props.motion; return typeof m === "function" ? reducedMotion() : still(m as never); };
  const fx = (el: Element, kind: BlockNotesMotionKind, frames: Keyframe[], i = 0): Promise<void> => {
    if (!ready || off()) return Promise.resolve();
    const m = props.motion;
    if (typeof m === "function") return Promise.resolve(m(el as HTMLElement, kind)).then(() => {}, () => {});
    const o = m && typeof m === "object" ? m : {};
    const [duration, easing] = BASE[kind];
    return play(el, frames, { duration: o.duration ?? duration, easing: (typeof m === "string" && m !== "smooth" ? m : o.easing) ?? easing, delay: i * (o.stagger ?? 35) }).finished;
  };
  // FLIP: the blocks glide from where they were (measured before a change) to where they are
  const glide = (first: Map<HTMLElement, DOMRect>): void => {
    for (const [el, a] of first) {
      if (!el.isConnected || el.hidden) continue;
      const b = el.getBoundingClientRect();
      const dx = a.left - b.left, dy = a.top - b.top;
      if (dx || dy) void fx(el, "move", [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }]);
    }
  };
  const measure = (): Map<HTMLElement, DOMRect> => {
    const m = new Map<HTMLElement, DOMRect>();
    if (!ready || off()) return m;
    for (const v of views.values()) if (!v.el.hidden) m.set(v.el, v.el.getBoundingClientRect());
    return m;
  };
  const say = (text: string): void => { live.set(""); queueMicrotask(() => live.set(text)); };

  // ------------------------------------------------------------------ the document
  const apply = (next: Block[]): void => {
    doc.set(next);
    lastOut = next;
    set(next);
    sync();
  };
  const where = (): { id: string; at: number | "end" } | null => {
    const v = focusId ? views.get(focusId) : null;
    if (!v?.ed) return focusId ? { id: focusId, at: "end" } : null;
    const s = ops.saveSel(v.ed);
    return { id: v.id, at: s ? Math.max(0, Math.min(...s) - 1) : "end" };
  };
  const commit = (next: Block[], label: string, focus?: { id: string; at: number | "start" | "end" } | null, merge?: string): void => {
    const prev = doc.peek();
    if (next === prev) return;
    // together: the change goes out as ops; undo is the collab's (only this person's edits come back)
    if (collab) { apply(next); share(label, merge); if (focus) focusBlock(focus.id, focus.at); return; }
    const before = where();
    apply(next);
    history.push({ label, ...(merge ? { merge } : {}), undo: () => { apply(prev); if (before) focusBlock(before.id, before.at); }, redo: () => { apply(next); if (focus) focusBlock(focus.id, focus.at); } });
    if (focus) focusBlock(focus.id, focus.at);
  };
  const change = (bid: string, p: Partial<Block>, label = t`Edit`, merge?: string): void => commit(M.patch(doc.peek(), bid, p), label, null, merge);

  effect(() => {
    const v = get();
    if (v === lastOut) return;
    lastOut = v;
    untrack(() => {
      const list = v && v.length ? M.normalize(v) : props.markdown ? M.fromMarkdown(props.markdown) : M.normalize([]);
      doc.set(list);
      if (mounted) sync();
    });
  });

  const visible = (): Block[] => { const hidden = M.hiddenIds(doc.peek(), isOpen); return doc.peek().filter((b) => !hidden.has(b.id)); };
  const neighbour = (bid: string, dir: -1 | 1): Block | undefined => { const vis = visible(); const i = vis.findIndex((b) => b.id === bid); return vis[i + dir]; };

  // ------------------------------------------------------------------ together (march/collab)
  // blocks travel as records by id with an `order` key; a local edit sends only what changed (field by field)
  const orders = new Map<string, string>();
  let shared: (Block & { order: string })[] = [];
  let sending = false;
  const withOrders = (list: readonly Block[]): (Block & { order: string })[] => {
    // keep the longest run of keys already in order; the moved and new blocks get keys between their neighbours
    const keys = list.map((b) => orders.get(b.id) ?? null);
    const keep = new Array<boolean>(list.length).fill(false);
    const tails: number[] = [], prevOf: number[] = new Array(list.length).fill(-1);
    keys.forEach((k, i) => {
      if (k == null) return;
      let lo = 0, hi = tails.length;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (keys[tails[mid]!]! < k) lo = mid + 1; else hi = mid; }
      if (lo > 0) prevOf[i] = tails[lo - 1]!;
      tails[lo] = i;
    });
    for (let i = tails.length ? tails[tails.length - 1]! : -1; i >= 0; i = prevOf[i]!) keep[i] = true;
    const out: (Block & { order: string })[] = [];
    let last: string | null = null;
    list.forEach((b, i) => {
      let k = keep[i] ? keys[i]! : null;
      if (k == null) {
        let next: string | null = null;
        for (let j = i + 1; j < list.length; j++) if (keep[j]) { next = keys[j]!; break; }
        k = orderKey(last, next);
      }
      orders.set(b.id, k);
      last = k;
      out.push({ ...b, order: k });
    });
    return out;
  };
  const share = (label: string, merge?: string): void => {
    if (!collab) return;
    const next = withOrders(doc.peek());
    const changes = listChanges(["blocks"], shared, next);
    shared = next;
    if (!changes.length) return;
    sending = true;
    try { collab.apply(changes, { label, ...(merge ? { merge } : {}) }); } finally { sending = false; }
  };
  const fromShared = (): Block[] => {
    const recs = ordered((collab!.doc() as NotesDoc | undefined)?.blocks ?? {});
    const cur = new Map(doc.peek().map((b) => [b.id, b]));
    return recs.map((r) => {
      const { order, ...b } = r as Block & { order?: string };
      if (order) orders.set(b.id, order);
      const old = cur.get(b.id);
      return old && deepEqual(old, b) ? old : (b as Block);
    });
  };
  const here = (bid: string | null): void => { collab?.setPresence({ selection: bid ? [bid] : [] }); };
  if (collab) {
    // the shared document wins; an empty one is seeded with ours (not an undo step)
    // (read now: the value effect above may run later when this editor is created inside another computation)
    const given = untrack(get);
    lastOut = given;
    const own = given && given.length ? M.normalize(given) : props.markdown ? M.fromMarkdown(props.markdown) : null;
    const start = untrack(fromShared);
    if (start.length) { doc.set(start); lastOut = start; set(start); }
    else {
      doc.set(own ?? M.normalize([]));
      if (own) {
        shared = withOrders(doc.peek());
        sending = true;
        try { collab.apply(shared.map((b) => ({ path: ["blocks", b.id], value: b })), { undo: false }); } finally { sending = false; }
      }
    }
    shared = withOrders(doc.peek());
    onCleanup(collab.subscribe(() => {
      if (sending) return;
      let list = untrack(fromShared);
      shared = list.map((b) => ({ ...b, order: orders.get(b.id)! }));
      // everything deleted: an empty paragraph to write on (shared once it is edited)
      if (!list.length) list = doc.peek().length === 1 && !doc.peek()[0]!.text && !shared.length && doc.peek()[0]!.type === "paragraph" ? doc.peek() : M.normalize([]);
      if (list.length === doc.peek().length && list.every((b, i) => b === doc.peek()[i])) return;
      apply(list);
    }));
    // others beside the block they are in
    effect(() => {
      const peers = collab.peers();
      untrack(() => {
        for (const v of views.values()) {
          const inBlock = peers.filter((p) => p.selection?.includes(v.id));
          v.el.classList.toggle("has-peer", inBlock.length > 0);
          v.el.querySelector(":scope > .m-bn-peers")?.remove();
          if (!inBlock.length) continue;
          const tone = (p: (typeof peers)[number]): string => { const c = p.color || peerColor(p.actor); return c.startsWith("#") ? c : `var(--m-${c})`; };
          setStyle(v.el, { "--m-bn-peer": tone(inBlock[0]!) });
          v.el.append(h("div", { class: "m-bn-peers", "aria-hidden": "true" }, ...inBlock.map((p) => h("span", { class: "m-bn-peer", style: { "--m-bn-peer": tone(p) } }, p.name || p.actor))) as Element);
        }
      });
    });
  }

  // ------------------------------------------------------------------ focus and caret
  const focusBlock = (bid: string, at: number | "start" | "end" = "end"): void => {
    const v = views.get(bid);
    if (!v) return;
    if (v.ed && !ro()) {
      v.ed.focus({ preventScroll: false });
      const len = (v.ed.textContent ?? "").length;
      const pos = at === "start" ? 1 : at === "end" ? 1 + len : 1 + clamp(at, 0, len);
      ops.restoreSel(v.ed, [pos, pos]);
    } else (v.el.querySelector<HTMLElement>("textarea, input") ?? v.el).focus();
  };
  const sel = (ed: HTMLElement): ops.Sel | null => ops.saveSel(ed);
  const blank = (ed: HTMLElement): boolean => !(ed.textContent ?? "").length && !ed.querySelector("[data-mention],img");
  const before = (ed: HTMLElement): string => { const s = sel(ed); return (s ? ops.textBefore(ed, s) : ed.textContent ?? "").replace(/ /g, " "); };
  const atStart = (ed: HTMLElement): boolean => { const s = sel(ed); return s ? s[0] === s[1] && ops.textBefore(ed, s) === "" : blank(ed); };
  const atEnd = (ed: HTMLElement): boolean => { const s = sel(ed); return !s || (s[0] === s[1] && s[0] >= 1 + (ed.textContent ?? "").length); };
  // the caret is on the first / last line of the block (no layout: at its start / end)
  const edgeLine = (ed: HTMLElement, up: boolean): boolean => {
    const s = docOf().getSelection?.();
    if (!s || !s.rangeCount || !s.isCollapsed) return up ? atStart(ed) : atEnd(ed);
    const r = s.getRangeAt(0).getClientRects?.()[0];
    if (!r || (!r.height && !r.width)) return up ? atStart(ed) : atEnd(ed);
    const box = ed.getBoundingClientRect(), lh = parseFloat(globalThis.getComputedStyle?.(ed).lineHeight ?? "") || 20;
    return up ? r.top - box.top < lh * 0.75 : box.bottom - r.bottom < lh * 0.75;
  };
  const markEmpty = (ed: HTMLElement): void => { ed.classList.toggle("is-empty", blank(ed)); };
  const fill = (ed: HTMLElement, md: string): void => {
    while (ed.firstChild) ed.removeChild(ed.firstChild);
    const d = docOf(), p = d.createElement("p"), holder = d.createElement("div");
    markdownNodes(md, { images: false, newTab: false }).forEach((n, i) => {
      if (i) p.appendChild(d.createElement("br"));
      const items = /^(ul|ol)$/i.test(n.tagName) ? Array.from(n.children) : [n];
      items.forEach((x, k) => { if (k) p.appendChild(d.createElement("br")); while (x.firstChild) p.appendChild(x.firstChild); });
    });
    holder.appendChild(p);
    ed.appendChild(sanitizeNode(holder));
    ops.tidy(ed);
    markEmpty(ed);
  };

  // ------------------------------------------------------------------ edits
  const indentIds = (ids: string[], by: 1 | -1): void => {
    const next = M.indent(doc.peek(), new Set(ids), by);
    if (next.every((b, i) => b === doc.peek()[i])) return;
    commit(next, by > 0 ? t`Indent` : t`Outdent`, focusId && !selected.peek().length ? where() : null);
  };
  const moveIds = (ids: string[], dir: -1 | 1): void => {
    const next = M.move(doc.peek(), new Set(ids), dir);
    if (next.every((b, i) => b === doc.peek()[i])) return;
    const at = where();
    commit(next, t`Move`);
    if (selected.peek().length) views.get(cursorId ?? ids[0]!)?.el.focus(); else if (at) focusBlock(at.id, at.at);
    const vis = visible(), pos = vis.findIndex((b) => b.id === ids[0]) + 1;
    say(L().moved?.(pos, vis.length) ?? t`Moved to position ${pos} of ${vis.length}`);
  };
  const removeIds = (ids: string[]): void => {
    if (!ids.length) return;
    const prev = neighbour(ids[0]!, -1) ?? neighbour(ids[ids.length - 1]!, 1);
    clearSel();
    commit(M.remove(doc.peek(), new Set(ids)), t`Delete`);
    const target = prev && views.get(prev.id) ? prev.id : doc.peek()[0]!.id;
    focusBlock(target, "end");
    say(L().deleted?.(ids.length) ?? (ids.length > 1 ? t`${ids.length} blocks deleted` : t`Block deleted`));
  };
  const duplicateIds = (ids: string[]): void => {
    const [next, copies] = M.duplicate(doc.peek(), new Set(ids));
    if (!copies.length) return;
    commit(next, t`Duplicate`);
    if (selected.peek().length) { anchorId = copies[0]!; selectBlocks(copies); } else focusBlock(copies[0]!, "end");
  };
  const turn = (ids: string[], type: string): void => {
    const extra = defOf(type)?.create?.() ?? {};
    let next = M.turnInto(doc.peek(), new Set(ids), type, textTypes());
    if (Object.keys(extra).length) for (const i of ids) next = M.patch(next, i, extra);
    commit(next, t`Turn into`, ids.length === 1 && hasText(type) ? where() : null);
    say(L().turned?.(typeName(type)) ?? t`Turned into ${typeName(type)}`);
  };
  /** Add a block of `type` after `after` (or turn an empty `after` into it). */
  const addType = (type: string, after: string, text: string): void => {
    const extra = defOf(type)?.create?.() ?? {};
    const list = M.patch(doc.peek(), after, { text });
    const cur = list.find((b) => b.id === after)!;
    if (!text.trim() && hasText(cur.type) && cur.type !== "image") {
      let next = M.turnInto(list, new Set([after]), type, textTypes());
      next = M.patch(next, after, { ...extra, ...(type === "todo" ? { checked: false } : {}), ...(type === "toggle" ? { open: true } : {}) });
      // a divider leaves a paragraph to write on
      if (type === "divider") { const p = M.makeBlock("paragraph", { indent: M.indentOf(cur) }); next = M.insertAfter(next, after, [p]); commit(next, t`Add block`, { id: p.id, at: "start" }); }
      else commit(next, t`Add block`, { id: after, at: "start" });
    } else {
      const b = M.makeBlock(type, { indent: M.indentOf(cur), ...(type === "todo" ? { checked: false } : {}), ...(type === "toggle" ? { open: true } : {}), ...extra });
      commit(M.insertAfter(list, after, [b]), t`Add block`, { id: b.id, at: "start" });
    }
    say(L().added?.(typeName(type)) ?? t`${typeName(type)} added`);
  };

  // Enter: split the block at the caret
  const split = (v: View): void => {
    const ed = v.ed!, b = v.blk.peek();
    const s = sel(ed);
    let head = serialize(ed), tail = "";
    if (s && typeof docOf().createRange === "function") {
      if (s[0] !== s[1]) { ops.rangeOf(ed, s).deleteContents(); ops.tidy(ed); }
      const [n, o] = ops.pointOf(ed, Math.min(...s));
      const p = ed.firstElementChild!;
      const r = docOf().createRange();
      r.setStart(n, o);
      r.setEnd(p, p.childNodes.length);
      const frag = r.extractContents();
      ops.tidy(ed);
      head = serialize(ed);
      const holder = docOf().createElement("div"), tp = docOf().createElement("p");
      tp.appendChild(frag);
      holder.appendChild(tp);
      ops.tidy(holder);
      tail = serialize(holder);
    }
    const list = doc.peek();
    // an empty item leaves its list (one level out first)
    if (!head && !tail && M.CONTINUES.has(b.type)) {
      if (M.indentOf(b) > 0) { indentIds([b.id], -1); return; }
      commit(M.turnInto(list, new Set([b.id]), "paragraph", textTypes()), t`Paragraph`, { id: b.id, at: "start" });
      return;
    }
    const kind = M.CONTINUES.has(b.type) ? b.type : "paragraph";
    const extra = kind === "todo" ? { checked: false } : kind === "toggle" ? { open: false } : {};
    if (!head && tail) {
      // at the start: an empty block above, the caret stays
      const above = M.makeBlock(kind, { indent: M.indentOf(b), ...extra });
      const i = list.findIndex((x) => x.id === b.id);
      commit([...list.slice(0, i), above, ...M.patch(list, b.id, { text: tail }).slice(i)], t`New block`, { id: b.id, at: "start" });
      return;
    }
    // the end of an open toggle: its first child
    const child = b.type === "toggle" && isOpen(b) && !tail;
    const nb = child ? M.makeBlock("paragraph", { indent: M.indentOf(b) + 1 }) : M.makeBlock(kind, { indent: M.indentOf(b), text: tail, ...extra });
    const patched = M.patch(list, b.id, { text: head });
    const i = patched.findIndex((x) => x.id === b.id);
    commit([...patched.slice(0, i + 1), nb, ...patched.slice(i + 1)], t`New block`, { id: nb.id, at: "start" });
  };
  // Backspace at the start
  const backspace = (v: View): void => {
    const b = v.blk.peek();
    if (b.type !== "paragraph" && textTypes().has(b.type)) { commit(M.turnInto(doc.peek(), new Set([b.id]), "paragraph", textTypes()), t`Paragraph`, { id: b.id, at: "start" }); return; }
    if (M.indentOf(b) > 0) { indentIds([b.id], -1); return; }
    const prev = neighbour(b.id, -1);
    if (!prev) return;
    if (!hasText(prev.type) || prev.type === "image") {
      if (prev.type === "code") { focusBlock(prev.id, "end"); return; }
      commit(M.remove(doc.peek(), new Set([prev.id])), t`Delete`, { id: b.id, at: "start" });
      return;
    }
    const len = (views.get(prev.id)?.ed?.textContent ?? "").length;
    commit(M.merge(doc.peek(), prev.id, b.id), t`Merge`, { id: prev.id, at: len });
  };
  // Delete at the end
  const forward = (v: View): void => {
    const b = v.blk.peek(), next = neighbour(b.id, 1);
    if (!next || next.type === "code") return;
    const len = (v.ed?.textContent ?? "").length;
    if (!hasText(next.type) || next.type === "image") { commit(M.remove(doc.peek(), new Set([next.id])), t`Delete`, { id: b.id, at: len }); return; }
    commit(M.merge(doc.peek(), b.id, next.id), t`Merge`, { id: b.id, at: len });
  };
  // Ctrl+Enter: tick a to-do, open / close a toggle
  const activate = (v: View): void => {
    const b = v.blk.peek();
    if (b.type === "todo") setChecked(v, !b.checked);
    else if (b.type === "toggle") toggleOpen(v);
  };
  const setChecked = (v: View, on: boolean): void => {
    if (ro()) return;
    change(v.id, { checked: on }, t`Check`);
    const box = v.el.querySelector(".m-bn-check");
    if (box) void fx(box, "check", [{ transform: "scale(.7)" }, { transform: "scale(1.15)", offset: 0.6 }, { transform: "none" }]);
    if (v.ed) void fx(v.ed, "check", on ? [{ opacity: 1 }, { opacity: 0.45 }, { opacity: 1 }] : [{ opacity: 0.6 }, { opacity: 1 }]);
  };
  const toggleOpen = (v: View): void => {
    const b = v.blk.peek();
    if (ro()) { roOpen.set(b.id, !isOpen(b)); roTick.set(roTick.peek() + 1); sync(); return; }
    change(b.id, { open: !b.open }, b.open ? t`Collapse` : t`Expand`);
  };

  // ------------------------------------------------------------------ "/" commands
  const slashItems = computed((): TypeEntry[] => {
    const s = slash();
    if (!s) return [];
    const all = entries();
    return s.query ? rank(s.query, all, (x) => ({ title: x.name(), keywords: x.keywords })).map((r) => r.item) : all;
  });
  const closeSlash = (): void => { if (slash.peek()) slash.set(null); };
  const pickSlash = (i: number): void => {
    const s = slash.peek(), item = slashItems.peek()[i];
    if (!s || !item) return;
    slash.set(null);
    const v = views.get(s.id);
    if (!v) return;
    let text = v.blk.peek().text ?? "";
    if (s.typed && v.ed) {
      const at = sel(v.ed);
      if (at && typeof docOf().createRange === "function") { ops.deleteBefore(v.ed, at, s.query.length + 1); ops.tidy(v.ed); text = serialize(v.ed); }
      else text = text.replace(new RegExp(`/${s.query.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&")}$`), "");
    }
    addType(item.type, s.id, text);
  };
  const slashNav = listNav({ count: () => slashItems.peek().length, active: slashActive, onPick: pickSlash, isOpen: () => !!slash.peek() });
  const updateSlash = (v: View): void => {
    if (props.slash === false || !v.ed) return;
    const m = /(?:^|\s)\/([\p{L}\p{N}-]{0,24})$/u.exec(before(v.ed));
    const cur = slash.peek();
    if (m) { if (!cur || cur.query !== m[1] || cur.id !== v.id) batch(() => { slashActive.set(0); slash.set({ id: v.id, query: m[1]!, typed: true }); }); }
    else if (cur && (cur.typed || cur.id !== v.id)) slash.set(null);
  };
  /** "+": a new empty block below, with the command list open on it. */
  const addBelow = (bid: string): void => {
    if (ro()) return;
    const b = M.makeBlock("paragraph", { indent: M.indentOf(doc.peek().find((x) => x.id === bid)) });
    commit(M.insertAfter(doc.peek(), bid, [b]), t`Add block`, { id: b.id, at: "start" });
    if (props.slash !== false) batch(() => { slashActive.set(0); slash.set({ id: b.id, query: "", typed: false }); });
  };

  // ------------------------------------------------------------------ block selection
  const clearSel = (): void => { if (selected.peek().length) { selected.set([]); props.onSelect?.([]); } };
  const selectBlocks = (ids: string[], cursor = ids[ids.length - 1]): void => {
    if (!ids.length) { clearSel(); return; }
    selected.set(ids);
    cursorId = cursor ?? null;
    if (anchorId == null || !ids.includes(anchorId)) anchorId = ids[0]!;
    closeSlash();
    fmt.set(null);
    docOf().getSelection?.()?.removeAllRanges?.();
    if (cursorId) views.get(cursorId)?.el.focus();
    props.onSelect?.(ids);
    say(L().selected?.(ids.length) ?? (ids.length > 1 ? t`${ids.length} blocks selected` : t`${typeName(doc.peek().find((b) => b.id === ids[0])?.type ?? "")} selected`));
  };
  const range = (a: string, b: string): string[] => {
    const vis = visible().map((x) => x.id);
    const i = vis.indexOf(a), j = vis.indexOf(b);
    if (i < 0 || j < 0) return [b];
    return i <= j ? vis.slice(i, j + 1) : vis.slice(j, i + 1);
  };
  const extendTo = (target: string): void => { const from = anchorId ?? cursorId ?? target; anchorId = from; selectBlocks(range(from, target), target); };
  const selKey = (e: KeyboardEvent): void => {
    const ids = selected.peek();
    if (!ids.length) return;
    const t0 = e.target as Element | null;
    if (t0 && t0.closest(".m-bn-text, input, textarea")) return;
    if (undoKeys(e, history)) return;
    const cur = cursorId ?? ids[ids.length - 1]!;
    const k = e.key;
    if (e.altKey && e.shiftKey && (k === "ArrowUp" || k === "ArrowDown")) { e.preventDefault(); if (!ro()) moveIds(ids, k === "ArrowUp" ? -1 : 1); return; }
    if (k === "ArrowUp" || k === "ArrowDown") {
      e.preventDefault();
      const n = neighbour(cur, k === "ArrowUp" ? -1 : 1);
      if (!n) return;
      if (e.shiftKey) extendTo(n.id); else { anchorId = n.id; selectBlocks([n.id]); }
      return;
    }
    if (k === "Escape") { e.preventDefault(); clearSel(); focusBlock(cur, "end"); return; }
    if (k === "Enter") { e.preventDefault(); clearSel(); const v = views.get(cur); if (v?.blk.peek().type === "toggle" && !v.ed) toggleOpen(v); focusBlock(cur, "end"); return; }
    if (isMod(e) && k.toLowerCase() === "a") { e.preventDefault(); anchorId = visible()[0]?.id ?? null; selectBlocks(visible().map((b) => b.id)); return; }
    if (ro()) return;
    if (k === "Backspace" || k === "Delete") { e.preventDefault(); removeIds(ids); return; }
    if (isMod(e) && k.toLowerCase() === "d") { e.preventDefault(); duplicateIds(ids); return; }
    if (k === "Tab") { e.preventDefault(); indentIds(ids, e.shiftKey ? -1 : 1); views.get(cur)?.el.focus(); return; }
    if (isMod(e) && k === "/") { e.preventDefault(); menu.set(cur); return; }
  };
  const copySel = (e: ClipboardEvent, cut: boolean): void => {
    const ids = selected.peek();
    if (!ids.length || (e.target as Element | null)?.closest?.(".m-bn-text, input, textarea")) return;
    const set_ = new Set(ids);
    e.preventDefault();
    e.clipboardData?.setData("text/plain", M.toMarkdownDoc(doc.peek().filter((b) => set_.has(b.id)), customMd));
    if (cut && !ro()) removeIds(ids);
  };
  const customMd = (b: Block): string | null | undefined => defOf(b.type)?.toMarkdown?.(b);

  // ------------------------------------------------------------------ typing
  const commitText = (v: View, label = t`Typing`, merge?: string): void => {
    const ed = v.ed!;
    if (ops.hasForeign(ed)) { const s = sel(ed); ops.tidy(ed); ops.restoreSel(ed, s); }
    markEmpty(ed);
    const text = serialize(ed);
    if (text !== (v.blk.peek().text ?? "")) change(v.id, { text }, label, merge);
  };
  const SHORT: [RegExp, string][] = [[/^# $/, "h1"], [/^## $/, "h2"], [/^### $/, "h3"], [/^[-*+] $/, "bulleted"], [/^\d+[.)] $/, "numbered"], [/^\[[ xX]?\] $/, "todo"], [/^>> $/, "toggle"], [/^> $/, "quote"], [/^! $/, "callout"], [/^```(\w*) $/, "code"]];
  const shortcut = (v: View, e: InputEvent): boolean => {
    if (props.shortcuts === false || e.inputType !== "insertText" || !v.ed) return false;
    const ed = v.ed, b = v.blk.peek();
    const txt = (ed.textContent ?? "").replace(/ /g, " ");
    // "```" and "---" need no space
    const whole = txt === "```" ? "code" : txt === "---" && b.type === "paragraph" ? "divider" : null;
    let type: string | null = whole, cut = whole ? txt.length : 0, extra: Partial<Block> = {};
    if (!type && (e.data === " " || e.data === " ")) {
      const bf = before(ed);
      for (const [re, ty] of SHORT) {
        const m = re.exec(bf);
        if (!m || own(ty) === false) continue;
        type = ty; cut = bf.length;
        if (ty === "todo") extra = { checked: /x/i.test(bf) };
        if (ty === "code" && m[1]) extra = { lang: m[1] };
        break;
      }
    }
    if (!type || (type === b.type && !extra.checked) || !textTypes().has(b.type)) return false;
    const s = sel(ed);
    if (s && typeof docOf().createRange === "function") { ops.deleteBefore(ed, s, cut); ops.tidy(ed); }
    else { const p = ed.firstElementChild; if (p) p.textContent = txt.slice(cut); }
    const rest = serialize(ed);
    if (type === "divider") {
      const p = M.makeBlock("paragraph", { indent: M.indentOf(b) });
      commit(M.insertAfter(M.patch(M.turnInto(doc.peek(), new Set([b.id]), "divider", textTypes()), b.id, { text: "" }), b.id, [p]), t`Divider`, { id: p.id, at: "start" });
      return true;
    }
    let next = M.patch(doc.peek(), b.id, { text: rest });
    next = M.patch(M.turnInto(next, new Set([b.id]), type, textTypes()), b.id, { ...extra, ...(type === "code" ? { text: M.mdToPlain(rest) } : {}) });
    commit(next, typeName(type), { id: b.id, at: "start" });
    return true;
  };
  const onInput = (v: View, e: InputEvent): void => {
    if (ro() || !v.ed) return;
    if (shortcut(v, e)) return;
    commitText(v, t`Typing`, `typing:${v.id}`);
    updateSlash(v);
  };
  const htmlToMd = (html: string): string => {
    const holder = docOf().createElement("div");
    holder.appendChild(parseHtml(html));
    return toMarkdown(normalizeBlocks(holder, { topHeading: 1 }));
  };
  const onPaste = (v: View, e: ClipboardEvent): void => {
    e.preventDefault();
    if (ro() || !v.ed) return;
    const html = e.clipboardData?.getData("text/html") ?? "", text = (e.clipboardData?.getData("text/plain") ?? "").replace(/\r\n?/g, "\n");
    const md = html ? htmlToMd(html) : text;
    const many = /\n\s*\n/.test(md) || (/\n/.test(md) && /^(#{1,6} |[-*+] |\d+[.)] |> |```|---)/m.test(md));
    if (many) {
      const blocks = M.fromMarkdown(md);
      const list = doc.peek(), empty = blank(v.ed) && v.blk.peek().type === "paragraph";
      const next = M.insertAfter(empty ? M.remove(list, new Set([v.id])) : list, empty ? (neighbour(v.id, -1)?.id ?? null) : v.id, blocks);
      commit(next, t`Paste`, { id: blocks[blocks.length - 1]!.id, at: "end" });
      return;
    }
    const d = docOf(), frag = d.createDocumentFragment();
    if (html) {
      // the inline parts of the pasted HTML (formatting kept, blocks flattened)
      const src = parseHtml(html);
      for (const n of Array.from(src.childNodes)) {
        if (n.nodeType === 1 && /^(P|H\d|LI|BLOCKQUOTE|DIV|UL|OL)$/.test((n as Element).tagName)) { if (frag.childNodes.length) frag.appendChild(d.createTextNode(" ")); frag.appendChild(d.createTextNode((n.textContent ?? "").trim())); }
        else frag.appendChild(n);
      }
    } else frag.appendChild(d.createTextNode(text.replace(/\n/g, " ")));
    const s = sel(v.ed);
    if (s && typeof d.createRange === "function") ops.restoreSel(v.ed, ops.insertFragment(v.ed, s, frag));
    else v.ed.firstElementChild?.appendChild(frag);
    commitText(v, t`Paste`);
  };

  const onKey = (v: View, e: KeyboardEvent): void => {
    const ed = v.ed!;
    const s0 = slash.peek();
    if (s0 && s0.id === v.id) {
      if (slashNav(e)) return;
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeSlash(); return; }
      if (e.key === "Tab" && slashItems.peek().length) { e.preventDefault(); pickSlash(slashActive.peek()); return; }
    }
    if (undoKeys(e, history)) return;
    if (ro()) { if (e.key === "Escape") { e.preventDefault(); selectBlocks([v.id]); } return; }
    const tool = formatShortcut(e);
    if (tool) {
      e.preventDefault();
      if (MARK_OF[tool] || tool === "link") runTool(tool, v);
      else turn([v.id], tool === "ul" ? "bulleted" : tool === "ol" ? "numbered" : "quote");
      return;
    }
    const k = e.key;
    if (e.altKey && e.shiftKey && (k === "ArrowUp" || k === "ArrowDown")) { e.preventDefault(); moveIds([v.id], k === "ArrowUp" ? -1 : 1); return; }
    if (isMod(e) && !e.shiftKey && k.toLowerCase() === "d") { e.preventDefault(); duplicateIds([v.id]); return; }
    if (isMod(e) && k === "Enter") { e.preventDefault(); activate(v); return; }
    if (isMod(e) && k === "/") { e.preventDefault(); menu.set(v.id); return; }
    if (k === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); closeSlash(); split(v); return; }
    if (k === "Enter" && e.shiftKey) { e.preventDefault(); lineBreak(v); return; }
    if (k === "Backspace" && !isMod(e) && !e.altKey && atStart(ed)) { e.preventDefault(); backspace(v); return; }
    if (k === "Delete" && !isMod(e) && atEnd(ed)) { e.preventDefault(); forward(v); return; }
    if (k === "Tab") { e.preventDefault(); indentIds([v.id], e.shiftKey ? -1 : 1); return; }
    if (k === "Escape") { e.preventDefault(); closeSlash(); anchorId = v.id; selectBlocks([v.id]); return; }
    if ((k === "ArrowUp" || k === "ArrowDown") && !isMod(e) && !e.altKey && edgeLine(ed, k === "ArrowUp")) {
      const n = neighbour(v.id, k === "ArrowUp" ? -1 : 1);
      if (!n) return;
      e.preventDefault();
      if (e.shiftKey) { anchorId = v.id; extendTo(n.id); return; }
      focusBlock(n.id, k === "ArrowUp" ? "end" : "start");
    }
  };
  const lineBreak = (v: View): void => {
    const ed = v.ed!, s = sel(ed), d = docOf();
    if (s && typeof d.createRange === "function") {
      const br = d.createElement("br");
      const at = ops.insertFragment(ed, s, (() => { const f = d.createDocumentFragment(); f.appendChild(br); return f; })());
      if (!br.nextSibling) br.after(d.createElement("br"));
      ops.restoreSel(ed, at);
    } else ed.firstElementChild?.appendChild(d.createElement("br"));
    commitText(v, t`Line break`);
  };

  // ------------------------------------------------------------------ formatting bar
  const runTool = (tool: FormatTool, v?: View): void => {
    const view = v ?? (fmt.peek() ? views.get(fmt.peek()!) : undefined);
    if (!view?.ed || ro()) return;
    const ed = view.ed, s = sel(ed) ?? fmtSel;
    if (!s) return;
    if (tool === "link") {
      if (ops.linkAt(ed, s)) { ops.removeLinks(ed, s); ops.restoreSel(ed, s); commitText(view, t`Remove link`); fmtTick.set(fmtTick.peek() + 1); return; }
      if (s[0] === s[1]) return;
      fmtSel = s;
      fmt.set(view.id);
      batch(() => { linkText.set(""); linkMode.set(true); });
      return;
    }
    const mark = MARK_OF[tool];
    if (!mark || s[0] === s[1]) return;
    ops.toggleMark(ed, s, mark);
    ops.restoreSel(ed, s);
    commitText(view, t`Format`);
    fmtTick.set(fmtTick.peek() + 1);
  };
  const applyLink = (): void => {
    const href = linkText.peek().trim(), v = fmt.peek() ? views.get(fmt.peek()!) : undefined;
    if (!href || !isSafeLink(href) || !v?.ed || !fmtSel) return;
    v.ed.focus();
    ops.restoreSel(v.ed, fmtSel);
    ops.toggleMark(v.ed, fmtSel, "a", { href }, true);
    commitText(v, t`Link`);
    batch(() => { linkMode.set(false); fmt.set(null); });
  };
  const has = (mark: ops.Mark): boolean => {
    fmtTick();
    const v = fmt() ? views.get(fmt()!) : undefined, s = v?.ed ? sel(v.ed) ?? fmtSel : null;
    return !!(v?.ed && s && ops.hasMark(v.ed, s, mark));
  };
  on(docOf(), "selectionchange", () => {
    if (ro() || props.toolbar === false || linkMode.peek()) return;
    const s = docOf().getSelection?.();
    const n = s?.anchorNode ?? null;
    const ed = (n && (n.nodeType === 1 ? (n as Element) : n.parentElement))?.closest?.(".m-bn-text") as HTMLElement | null;
    if (!s || !ed || !root.contains(ed) || s.isCollapsed) { if (fmt.peek()) fmt.set(null); return; }
    const bid = ed.closest("[data-id]")?.getAttribute("data-id") ?? null;
    fmtSel = ops.saveSel(ed);
    batch(() => { fmt.set(bid); fmtTick.set(fmtTick.peek() + 1); });
  });
  const tools = (): readonly (FormatTool | "|")[] => (Array.isArray(props.toolbar) ? (props.toolbar as readonly (FormatTool | "|")[]) : ["bold", "italic", "strike", "code", "|", "link"]);

  // ------------------------------------------------------------------ the blocks
  const hint = (type: string): string => {
    if (type === "paragraph") return L().placeholder ?? props.placeholder ?? t`Type '/' for commands`;
    if (type === "image") return L().caption ?? t`Add a caption`;
    return typeName(type);
  };
  const editable = (v: View): HTMLElement => {
    const ed = h("div", {
      class: "m-bn-text", role: "textbox", "aria-multiline": "true", spellcheck: "true", translate: "no",
      contenteditable: () => (ro() ? "false" : "true"), tabindex: () => (props.disabled ? "-1" : "0"),
      "aria-label": () => typeName(v.blk().type), "aria-readonly": () => (props.readonly ? "true" : null), "aria-disabled": () => (props.disabled ? "true" : null),
      "data-placeholder": () => hint(v.blk().type),
      "aria-haspopup": "listbox", "aria-expanded": () => String(slash()?.id === v.id), "aria-controls": () => (slash()?.id === v.id ? `${id}-slash` : null),
      "aria-activedescendant": () => (slash()?.id === v.id && slashItems().length ? `${id}-slash-${slashActive()}` : null),
      onKeyDown: (e: KeyboardEvent) => onKey(v, e), onInput: (e: InputEvent) => onInput(v, e), onPaste: (e: ClipboardEvent) => onPaste(v, e),
      onBeforeInput: (e: InputEvent) => {
        if (ro()) return;
        if (e.inputType === "insertParagraph") { e.preventDefault(); if (!slash.peek()) split(v); }
        else if (e.inputType === "insertLineBreak") { e.preventDefault(); lineBreak(v); }
        else if (e.inputType === "historyUndo") { e.preventDefault(); void history.undo(); }
        else if (e.inputType === "historyRedo") { e.preventDefault(); void history.redo(); }
      },
      onFocus: () => { focusId = v.id; here(v.id); if (selected.peek().length) clearSel(); },
      onBlur: () => { if (slash.peek()?.id === v.id) later(() => { if (!root.contains(docOf().activeElement) && slash.peek()?.id === v.id) closeSlash(); }, 0); },
    }) as HTMLElement;
    fill(ed, v.blk.peek().text ?? "");
    v.ed = ed;
    return ed;
  };

  const bodyOf = (v: View): unknown => {
    const b = v.blk.peek(), type = b.type;
    v.ed = null;
    const d = defOf(type);
    if (d?.render && !isBuiltin(type)) {
      const ed = d.text !== false ? editable(v) : null;
      return h("div", { class: "m-bn-body m-bn-custom" }, d.render(b, { update: (p) => change(v.id, p), text: ed, readOnly: ro }));
    }
    switch (type) {
      case "divider": return h("div", { class: "m-bn-body m-bn-rule" }, h("hr", { class: "m-bn-hr" }));
      case "image": return imageBody(v);
      case "code": return codeBody(v);
      case "todo": return h("div", { class: "m-bn-body m-bn-row" },
        h("span", { class: "m-bn-check" }, h(Checkbox, {
          get value() { return !!v.blk().checked; }, setValue: (on: boolean) => setChecked(v, on),
          get "aria-label"() { return L().done ?? t`Done`; }, get disabled() { return !!props.disabled; }, get readonly() { return !!props.readonly; }, tabIndex: -1,
        })),
        editable(v));
      case "toggle": return h("div", { class: "m-bn-body m-bn-row" },
        h(IconButton, {
          class: "m-bn-fold", size: "xs", tabindex: "-1", title: false,
          icon: h(Chevron, { open: () => (roTick(), isOpen(v.blk())), motion: () => (off() ? false : "smooth") }),
          label: () => (isOpen(v.blk()) ? L().collapse ?? t`Collapse` : L().expand ?? t`Expand`), "aria-expanded": () => String((roTick(), isOpen(v.blk()))),
          disabled: () => !!props.disabled, onMouseDown: keepFocus, onClick: () => toggleOpen(v),
        }),
        editable(v));
      case "callout": return h("div", { class: "m-bn-body" }, h(Alert, {
        tone: () => v.blk().tone ?? "info", role: "note", class: "m-bn-callout-box",
        ...(b.icon ? { icon: h("span", { class: "m-bn-emoji" }, b.icon) } : {}),
        children: editable(v),
      }));
      case "bulleted": return h("div", { class: "m-bn-body m-bn-row" }, h("span", { class: "m-bn-marker", "aria-hidden": "true" }, "•"), editable(v));
      case "numbered": return h("div", { class: "m-bn-body m-bn-row" }, h("span", { class: "m-bn-marker m-bn-num", "aria-hidden": "true" }, () => `${v.num()}.`), editable(v));
      default: return h("div", { class: "m-bn-body" }, editable(v));
    }
  };

  const codeBody = (v: View): unknown => {
    const lang = signal(v.blk.peek().lang ?? "");
    const setLang = (): void => { const l = lang.peek().trim(); if (l !== (v.blk.peek().lang ?? "")) change(v.id, { lang: l || undefined }, t`Language`); };
    const langKey = computed(() => v.blk().lang ?? "");
    return h("div", { class: "m-bn-body m-bn-code" },
      h("div", { class: "m-bn-code-head" },
        h(TextInput, { value: lang, class: "m-bn-lang", get placeholder() { return L().language ?? t`Language`; }, get "aria-label"() { return L().language ?? t`Language`; }, get readonly() { return ro(); }, spellcheck: "false", autocomplete: "off",
          onBlur: setLang, onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); setLang(); } } })),
      () => { const l = langKey(); return untrack(() => h(SourceEditor, {
        language: l || "text", get value() { return v.blk().text ?? ""; }, get readonly() { return ro(); }, height: "auto", options: { lineNumbers: "off" }, label: () => `${typeName("code")}${l ? ` · ${l}` : ""}`,
        onChange: (x: string) => { if (x !== (v.blk.peek().text ?? "")) change(v.id, { text: x }, t`Typing`, `code:${v.id}`); },
        onFocus: () => { focusId = v.id; here(v.id); },
      } as SourceEditorProps)); });
  };

  const imageBody = (v: View): unknown => {
    const b = v.blk.peek();
    if (b.src) return h("figure", { class: "m-bn-body m-bn-figure" },
      h(Picture, { src: b.src, alt: b.alt ?? M.mdToPlain(b.text ?? ""), class: "m-bn-img" }),
      h("figcaption", { class: "m-bn-caption" }, editable(v)));
    if (ro()) return h("div", { class: "m-bn-body m-bn-image-empty is-readonly" }, glyph(imageIcon));
    const url = signal("");
    let file: HTMLInputElement | undefined;
    const embed = (): void => { const u = url.peek().trim(); if (u && isSafeLink(u)) change(v.id, { src: u }, typeName("image")); };
    const take = async (files: File[]): Promise<void> => {
      const f = files[0];
      if (!f || !props.upload) return;
      const src = await props.upload(f);
      if (src) change(v.id, { src, alt: f.name.replace(/\.[^.]+$/, "") }, typeName("image"));
    };
    return h("div", {
      class: "m-bn-body m-bn-image-empty",
      ref: (el: Element) => { if (props.upload) onCleanup(dropzone(el, { accept: "image/*", single: true, onFiles: (fs) => void take(fs), disabled: ro })); },
    },
      h("span", { class: "m-bn-image-icon", "aria-hidden": "true" }, glyph(imageIcon)),
      h("div", { class: "m-bn-image-row" },
        h(UrlInput, { value: url, class: "m-bn-url", get placeholder() { return L().imageUrl ?? t`Paste an image address`; }, get "aria-label"() { return L().imageUrl ?? t`Paste an image address`; },
          onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); embed(); } } }),
        h(Button, { size: "sm", onClick: embed }, () => L().embed ?? t`Embed`),
        props.upload ? h(Button, { size: "sm", variant: "ghost", onClick: () => file?.click() }, () => L().upload ?? t`Upload`) : null),
      props.upload ? h("span", { class: "m-bn-image-hint" }, () => L().dropImage ?? t`or drop an image here`) : null,
      props.upload ? h("input", { type: "file", accept: "image/*", hidden: true, tabindex: "-1", "aria-hidden": "true", ref: (el: HTMLInputElement) => { file = el; },
        onChange: (e: Event) => { const el = e.target as HTMLInputElement; void take(Array.from(el.files ?? [])); el.value = ""; } }) : null);
  };

  const gutter = (v: View): Element => {
    const handle = h(IconButton, {
      class: "m-bn-handle", size: "xs", tabindex: "-1", title: false, icon: h("span", { class: "m-bn-grip", "aria-hidden": "true" }, "⋮⋮"),
      label: () => L().handle ?? t`Drag to move, click for the block menu`, "aria-haspopup": "menu", "aria-expanded": () => String(menu() === v.id),
      "aria-keyshortcuts": "Alt+Shift+ArrowUp Alt+Shift+ArrowDown", onMouseDown: keepFocus,
      onClick: () => { if (dragged) return; menu.set(menu.peek() === v.id ? null : v.id); },
    }) as HTMLElement;
    onCleanup(dragOn(v, handle));
    return h("div", { class: "m-bn-gutter" },
      h(IconButton, { class: "m-bn-add", size: "xs", tabindex: "-1", title: false, icon: glyph(plus), label: () => L().add ?? t`Add a block below`, onMouseDown: keepFocus, onClick: () => addBelow(v.id) }),
      handle);
  };

  const createView = (b: Block): View => createRoot((dispose) => {
    const v = { id: b.id, blk: signal(b), num: signal(0), ed: null, dispose } as unknown as View;
    // what redraws the body: the type, an image's address, a callout's icon, and a custom block's data
    const key = computed(() => { const x = v.blk(); return `${x.type}|${x.type === "image" ? (x.src ?? "") : ""}|${x.type === "callout" ? (x.icon ?? "") : ""}|${isBuiltin(x.type) ? "" : JSON.stringify(x.data ?? null)}`; });
    let builds = 0;
    v.el = h("div", {
      class: () => cx("m-bn-block", `m-bn-${v.blk().type}`, isSel().has(v.id) && "is-selected", v.blk().type === "todo" && v.blk().checked && "is-done", v.blk().type === "toggle" && (roTick(), isOpen(v.blk())) && "is-open"),
      role: "listitem", "aria-label": () => typeName(v.blk().type), "aria-level": () => String(M.indentOf(v.blk()) + 1), "data-id": b.id, "data-type": () => v.blk().type,
      "aria-selected": () => (isSel().has(v.id) ? "true" : null), tabindex: "-1",
      style: () => ({ "--m-bn-indent": String(M.indentOf(v.blk())) }),
      onPointerDown: (e: PointerEvent) => {
        if (!e.shiftKey) return;
        e.preventDefault();
        const from = cursorId ?? focusId ?? v.id;
        anchorId = selected.peek().length ? anchorId ?? from : from;
        extendTo(v.id);
      },
    },
      () => (ro() || props.handles === false ? null : untrack(() => gutter(v))),
      () => {
        key();
        return untrack(() => {
          const body = bodyOf(v);
          if (builds++ && ready) queueMicrotask(() => { const el = v.el.querySelector(".m-bn-body"); if (el) void fx(el, "morph", [{ opacity: 0.3, transform: "scale(.97)" }, { opacity: 1, transform: "none" }]); });
          return body;
        });
      }) as HTMLElement;
    // text from outside (undo, a new value) is drawn again; while typing it is the same
    effect(() => { const x = v.blk(); const ed = v.ed; if (ed && x.type !== "code" && untrack(() => serialize(ed)) !== (x.text ?? "")) fill(ed, x.text ?? ""); });
    return v;
  }, owner);

  const leave = (v: View): void => {
    const el = v.el;
    el.setAttribute("aria-hidden", "true");
    el.classList.add("is-leaving");
    (el as HTMLElement & { inert: boolean }).inert = true;
    const done = (): void => {
      const first = measure();
      first.delete(el);
      el.remove();
      v.dispose();
      glide(first);
    };
    if (!ready || off() || el.hidden || !el.isConnected) { el.remove(); v.dispose(); return; }
    void fx(el, "exit", [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.97, .4)" }]).then(done);
  };

  /** Draw the document: create / update / remove views, order them, hide what a closed toggle covers, animate. */
  const sync = (): void => {
    const list = doc.peek();
    const first = measure();
    const keep = new Set(list.map((b) => b.id));
    for (const [k, v] of views) if (!keep.has(k)) { views.delete(k); first.delete(v.el); leave(v); }
    const hidden = M.hiddenIds(list, isOpen), nums = M.numbers(list);
    const fresh: HTMLElement[] = [], shown: HTMLElement[] = [];
    batch(() => {
      for (const b of list) {
        let v = views.get(b.id);
        if (!v) { v = createView(b); views.set(b.id, v); fresh.push(v.el); }
        else if (v.blk.peek() !== b) v.blk.set(b);
        v.num.set(nums.get(b.id) ?? 0);
        const hide = hidden.has(b.id);
        if (v.el.hidden !== hide) { v.el.hidden = hide; if (!hide && !fresh.includes(v.el)) shown.push(v.el); }
      }
    });
    let prev: Element | null = null;
    for (const b of list) {
      const el = views.get(b.id)!.el;
      const want: ChildNode | null = prev ? prev.nextSibling : listEl.firstChild;
      if (want !== el) listEl.insertBefore(el, want);
      prev = el;
    }
    root.classList.toggle("is-blank", list.length === 1 && !list[0]!.text && list[0]!.type === "paragraph");
    if (!ready) return;
    glide(first);
    fresh.forEach((el, i) => void fx(el, "enter", RISE, i));
    shown.forEach((el, i) => void fx(el, "unfold", [{ opacity: 0, transform: "translateY(-8px)" }, { opacity: 1, transform: "none" }], i));
  };

  // ------------------------------------------------------------------ drag to reorder (drag behavior + ghost)
  const drop = h("div", { class: "m-bn-drop", "aria-hidden": "true", hidden: true }) as HTMLElement;
  const dragOn = (v: View, handle: HTMLElement): (() => void) => {
    let ghost: DragGhost | null = null, ids: string[] = [], to: number | null = null;
    return draggable(handle, {
      disabled: () => ro(),
      onStart: (p) => {
        ids = selected.peek().includes(v.id) ? selected.peek().slice() : [v.id];
        const box = v.el.getBoundingClientRect();
        const copy = v.el.cloneNode(true) as HTMLElement;
        copy.classList.add("m-bn-ghost");
        setStyle(copy, { width: `${box.width}px` });
        ghost = dragGhost(copy, { offset: { x: box.left - p.clientX, y: box.top - p.clientY }, motion: () => !off() });
        for (const i of ids) views.get(i)?.el.classList.add("is-dragging");
        closeSlash();
        menu.set(null);
      },
      onMove: (p) => {
        ghost?.move(p.clientX, p.clientY);
        const list = doc.peek(), vis = visible().filter((b) => !ids.includes(b.id));
        const top = root.getBoundingClientRect().top;
        let target: Block | null = null;
        for (const b of vis) { const r = views.get(b.id)!.el.getBoundingClientRect(); if (p.clientY < r.top + r.height / 2) { target = b; break; } }
        const last = vis[vis.length - 1];
        const ref = target ? views.get(target.id)!.el.getBoundingClientRect().top : last ? views.get(last.id)!.el.getBoundingClientRect().bottom : top;
        to = target ? list.findIndex((b) => b.id === target!.id) : list.length;
        drop.hidden = false;
        setStyle(drop, { transform: `translateY(${ref - top}px)` });
      },
      onEnd: (_p, cancelled) => {
        drop.hidden = true;
        for (const i of ids) views.get(i)?.el.classList.remove("is-dragging");
        ghost?.leave([{ opacity: 1 }, { opacity: 0, scale: ".96" }]);
        ghost = null;
        dragged = true;
        later(() => { dragged = false; }, 0);
        if (cancelled || to == null) return;
        const next = M.moveTo(doc.peek(), new Set(ids), to);
        if (next.every((b, i) => b === doc.peek()[i])) return;
        commit(next, t`Move`);
        const vis = visible(), pos = vis.findIndex((b) => b.id === ids[0]) + 1;
        say(L().moved?.(pos, vis.length) ?? t`Moved to position ${pos} of ${vis.length}`);
      },
    });
  };

  // ------------------------------------------------------------------ menus
  const slashOpen = computed(() => !!slash());
  const caretAnchor = virtualAnchor(() => {
    const s = docOf().getSelection?.();
    const r = s?.rangeCount ? s.getRangeAt(0) : null;
    return r?.getClientRects?.()[0] ?? r?.getBoundingClientRect?.();
  }, () => listEl, () => (slash.peek() ? views.get(slash.peek()!.id)?.ed ?? null : null));
  const slashPanel = h(Popover, {
    anchor: () => caretAnchor, open: () => slashOpen(), role: null, flush: true, autoFocus: false, panelClass: "m-bn-slash",
    get motion() { return off() ? "none" : "scale"; },
    onOpenChange: (open: boolean) => { if (!open) closeSlash(); },
    children: () => h(OptionList<number>, {
      id: `${id}-slash`, keys: false, active: slashActive, check: false, size: "sm", label: () => L().commands ?? t`Blocks`,
      options: () => slashItems().map((it, i): OptionItem<number> => ({ value: i, label: it.name(), hint: it.hint(), icon: it.icon, trailing: it.key ? h(Kbd, { class: "m-bn-key" }, it.key) : undefined })),
      empty: () => L().noMatches ?? t`No matching blocks`, onPick: (i: number) => pickSlash(i),
    }),
  });

  const menuItems = (): OptionItem<string>[] => {
    const bid = menu();
    const b = bid ? doc().find((x) => x.id === bid) : undefined;
    if (!b) return [];
    const ids = selected().includes(b.id) ? selected() : [b.id];
    const n = ids.length;
    const out: OptionItem<string>[] = [
      { value: "dup", label: L().duplicate ?? t`Duplicate`, icon: copy, trailing: h(Kbd, { keys: "mod+d" }) },
      { value: "up", label: L().moveUp ?? t`Move up`, icon: arrowUp, trailing: h(Kbd, { keys: "alt+shift+up" }) },
      { value: "down", label: L().moveDown ?? t`Move down`, icon: arrowDown, trailing: h(Kbd, { keys: "alt+shift+down" }) },
      { value: "del", label: n > 1 ? `${L().delete ?? t`Delete`} (${n})` : L().delete ?? t`Delete`, icon: trash, trailing: h(Kbd, { keys: "del" }) },
    ];
    const g = L().turnInto ?? t`Turn into`;
    for (const e of entries()) out.push({ value: `type:${e.type}`, label: e.name(), icon: e.icon, group: g, trailing: e.type === b.type ? glyph(check) : undefined });
    if (b.type === "callout") { const tg = L().tone ?? t`Colour`; for (const tn of TONES) out.push({ value: `tone:${tn}`, label: L().tones?.[tn] ?? TONE_NAME[tn](), group: tg, trailing: (b.tone ?? "info") === tn ? glyph(check) : undefined }); }
    return out;
  };
  const pickMenu = (value: string): void => {
    const bid = menu.peek();
    menu.set(null);
    if (!bid) return;
    const ids = selected.peek().includes(bid) ? selected.peek().slice() : [bid];
    if (value === "dup") duplicateIds(ids);
    else if (value === "del") removeIds(ids);
    else if (value === "up" || value === "down") moveIds(ids, value === "up" ? -1 : 1);
    else if (value.startsWith("type:")) { turn(ids, value.slice(5)); if (ids.length === 1) focusBlock(ids[0]!, "end"); }
    else if (value.startsWith("tone:")) change(bid, { tone: value.slice(5) as CalloutTone }, L().tone ?? t`Colour`);
  };
  const menuPanel = h(Popover, {
    anchor: () => { const bid = menu(); const v = bid ? views.get(bid) : undefined; return v?.el.querySelector(".m-bn-handle") ?? v?.el ?? listEl; },
    open: () => !!menu(), role: null, flush: true, panelClass: "m-bn-menu", label: () => L().blockMenu ?? t`Block menu`, placement: "bottom-start",
    get motion() { return off() ? "none" : "scale"; },
    onOpenChange: (open: boolean, why: string) => {
      if (open) return;
      const bid = menu.peek();
      menu.set(null);
      if (why === "escape" && bid) { if (selected.peek().length) views.get(bid)?.el.focus(); else focusBlock(bid, "end"); }
    },
    children: () => h(OptionList<string>, { mode: "menu", size: "sm", label: () => L().blockMenu ?? t`Block menu`, options: menuItems, onPick: (x: string) => pickMenu(x) }),
  });

  const selAnchor = virtualAnchor(() => {
    const v = fmt() ? views.get(fmt()!) : undefined;
    const s = v?.ed ? sel(v.ed) ?? fmtSel : null;
    return v?.ed && s && typeof docOf().createRange === "function" ? ops.rangeOf(v.ed, s).getBoundingClientRect() : null;
  }, () => listEl);
  const formatPanel = h(Popover, {
    anchor: () => selAnchor, open: () => !!fmt() && props.toolbar !== false && !ro(), role: null, autoFocus: false, panelClass: "m-bn-format", placement: "top-start",
    get motion() { return off() ? "none" : "scale"; },
    onOpenChange: (open: boolean) => { if (!open) batch(() => { fmt.set(null); linkMode.set(false); }); },
    children: () => () => (linkMode()
      ? h("div", { class: "m-bn-link-row" },
        h(UrlInput, { value: linkText, class: "m-bn-link-input", get "aria-label"() { return L().linkAddress ?? t`Link address`; }, autocomplete: "off",
          ref: (el: HTMLInputElement) => queueMicrotask(() => el.focus()),
          onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); applyLink(); } else if (e.key === "Escape") { e.preventDefault(); linkMode.set(false); } } }),
        h(IconButton, { icon: glyph(check), size: "sm", label: () => L().applyLink ?? t`Apply`, disabled: () => !isSafeLink(linkText().trim()) || !linkText().trim(), onClick: applyLink }))
      : untrack(() => h(FormatToolbar<FormatTool>, {
        tools: tools() as readonly (FormatTool | "|")[], onTool: (tool: FormatTool) => runTool(tool), label: () => L().formatting ?? t`Formatting`, hints: true,
        pressed: { bold: () => has("strong"), italic: () => has("em"), strike: () => has("s"), code: () => has("code"), link: () => has("a") },
      }))),
  });

  // ------------------------------------------------------------------ root
  const listEl = h("div", {
    class: "m-bn-list", role: "list", "aria-label": () => L().editor ?? t`Notes`,
    onKeyDown: selKey, onCopy: (e: ClipboardEvent) => copySel(e, false), onCut: (e: ClipboardEvent) => copySel(e, true),
    onPointerDown: (e: PointerEvent) => { if (!e.shiftKey && selected.peek().length && !(e.target as Element | null)?.closest?.(".m-bn-gutter")) clearSel(); },
  }) as HTMLElement;
  const root = h("div", {
    class: () => cx("m-bn", ro() && "is-readonly", props.disabled && "is-disabled", isRtl(listEl) && "is-rtl", val(props.class)),
    "aria-disabled": () => (props.disabled ? "true" : null),
  }, listEl, drop, h("div", { class: "m-sr-only", "aria-live": "polite", role: "status" }, live), slashPanel, menuPanel, formatPanel) as HTMLElement;

  mounted = true;
  sync();
  ready = true;

  const api: BlockNotesApi = {
    focus: (bid) => focusBlock(bid ?? doc.peek()[0]!.id, "end"),
    blocks: () => doc.peek(),
    markdown: () => M.toMarkdownDoc(doc.peek(), customMd),
    setMarkdown: (md) => commit(M.fromMarkdown(md), t`Paste`),
    insert: (blk, after) => {
      const b = typeof blk === "string" ? M.makeBlock(blk, { ...(blk === "todo" ? { checked: false } : {}), ...(defOf(blk)?.create?.() ?? {}) }) : M.makeBlock(blk.type ?? "paragraph", blk);
      const list = doc.peek();
      commit(M.insertAfter(list, after === undefined ? list[list.length - 1]?.id ?? null : after, [b]), t`Add block`);
      say(L().added?.(typeName(b.type)) ?? t`${typeName(b.type)} added`);
      return b.id;
    },
    remove: (ids) => removeIds(typeof ids === "string" ? [ids] : ids.slice()),
    select: (ids) => selectBlocks(ids.slice()),
    undo: () => void history.undo(),
    redo: () => void history.redo(),
    history,
  };
  queueMicrotask(() => props.api?.(api));
  return root;
}
