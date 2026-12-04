// march/media-lib — the app's media library: images, videos and sounds kept in IndexedDB (files too), with folders
// (paths), tags, stars, a Turkish-safe fuzzy search, thumbnails, perceptual hashes for duplicates, and an optional
// remote copy through a StorageAdapter (march/media-lib/storage). Editors open from it and save to it.
//
//   import { mediaLibrary } from "march/media-lib";
//   const lib = mediaLibrary();                                   // the shared library (IndexedDB "march-media")
//   const a = await lib.add(file, { folder: "/Trips/2026", tags: ["sea"] });
//   lib.items()  lib.folders()  lib.tags()  lib.search("deniz", { kind: "image" })  lib.duplicates()
//   const [chosen] = await lib.pick({ kind: "image" });           // the MediaLibrary component in a dialog
//   await lib.add(edited, { name: "cover.webp", source: { from: "photo-editor", id: a.id } });
//
// Helpers: probe(blob) · thumbnail(blob, { size, type }) · dhash(source) · hamming(a, b) · audioPeaks(blob).
import { merr } from "../core/err.ts";
import { signal, computed, batch } from "../core/reactive.ts";
import { openDb, type Db } from "../db/index.ts";
import { rank } from "../ui/fold.ts";
import type { MediaAsset, MediaFilter, MediaKind, MediaLibrary, PickOptions, StorageAdapter } from "./types.ts";
import { probe, thumbnail, dhash, contentHash, groupDuplicates, kindOfType } from "./analyze.ts";

export type { MediaAsset, MediaFilter, MediaKind, MediaLibrary, PickOptions, StorageAdapter, MediaLicense, MediaUsage, PutOptions, StoredObject, TransferProgress, MultipartState, UploadState } from "./types.ts";
export { probe, thumbnail, dhash, hamming, audioPeaks, peaksOf, drawWave, contentHash, groupDuplicates, sniffType, kindOfType, canvas2d } from "./analyze.ts";
export type { ProbeResult, ThumbnailOptions, PixelData } from "./analyze.ts";

export interface MediaLibraryOptions {
  /** Database name (default "march-media"); two libraries with the same name share their data. */
  name?: string | undefined;
  /** "idb" (default: IndexedDB, memory where it is missing) or "memory" (gone on reload: demos, tests). */
  store?: "idb" | "memory" | undefined;
  /** Remote storage: sync() uploads assets there (through the upload manager, so UploadQueue shows them). */
  storage?: StorageAdapter | undefined;
  /** Edge of the square thumbnails in px (default 320). */
  thumbSize?: number | undefined;
  /** Key of an asset in remote storage (default "media/<id>/<name>"). */
  keyOf?: ((a: MediaAsset) => string) | undefined;
}

/** "/Trips//2026/" → "/Trips/2026"; "" → "/". */
export const normFolder = (p: string | undefined | null): string => `/${String(p ?? "").split("/").map((s) => s.trim()).filter((s) => s && s !== "." && s !== "..").join("/")}`;
/** "/Trips/2026" → ["/", "/Trips", "/Trips/2026"]. */
const ancestors = (p: string): string[] => { const parts = p.split("/").filter(Boolean); return ["/", ...parts.map((_, i) => `/${parts.slice(0, i + 1).join("/")}`)]; };
const inFolder = (folder: string, root: string, deep: boolean): boolean => folder === root || (deep && (root === "/" || folder.startsWith(`${root}/`)));
const kinds = (k: MediaFilter["kind"]): readonly MediaKind[] | null => (k == null ? null : typeof k === "string" ? [k] : k);
let seq = 0;
const newId = (): string => `${Date.now().toString(36)}${(++seq).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** A media library. `createMediaLibrary({ store: "memory" })` for a demo; mediaLibrary() is the app's shared one. */
export function createMediaLibrary(opts: MediaLibraryOptions = {}): MediaLibrary {
  const db: Db = openDb(opts.name ?? "march-media", {
    version: 1, memory: opts.store === "memory",
    stores: { assets: { key: "id" }, files: {}, thumbs: {}, folders: { key: "path" } },
  });
  const assets = db.store<MediaAsset>("assets"), files = db.store<Blob>("files"), thumbs = db.store<Blob>("thumbs"), folderStore = db.store<{ path: string }>("folders");
  const items = signal<MediaAsset[]>([], { name: "media.items" });
  const extra = signal<string[]>([]);
  const loading = signal(true);
  const urls = new Map<string, string>(); // asset id → object URL of its file; "thumb:" + id → of its thumbnail
  const canUrl = typeof URL !== "undefined" && typeof URL.createObjectURL === "function";
  let disposed = false;

  const revoke = (k: string): void => { const u = urls.get(k); if (u) { URL.revokeObjectURL(u); urls.delete(k); } };
  const thumbUrl = (id: string, b: Blob | undefined | null): string | undefined => {
    if (!b || !canUrl) return undefined;
    revoke(`thumb:${id}`);
    const u = URL.createObjectURL(b);
    urls.set(`thumb:${id}`, u);
    return u;
  };
  // the thumbnail URL is made per session: never stored
  const stored = (a: MediaAsset): MediaAsset => { const { thumb: _t, ...rest } = a; return rest as MediaAsset; };

  const ready = (async () => {
    try {
      const [list, fs] = await Promise.all([assets.find(), folderStore.find()]);
      const withThumbs = await Promise.all(list.map(async (a) => ({ ...a, thumb: thumbUrl(a.id, await thumbs.get(a.id)) ?? a.thumb })));
      if (disposed) return;
      batch(() => { items.set(withThumbs.sort((a, b) => b.created - a.created)); extra.set(fs.map((f) => f.path)); });
    } finally { loading.set(false); }
  })();

  const folders = computed(() => {
    const s = new Set<string>(["/"]);
    for (const p of [...extra(), ...items().map((a) => a.folder)]) for (const x of ancestors(normFolder(p))) s.add(x);
    return [...s].sort((a, b) => (a === "/" ? -1 : b === "/" ? 1 : a.localeCompare(b)));
  });
  const tags = computed(() => [...new Set(items().flatMap((a) => a.tags))].sort((a, b) => a.localeCompare(b)));
  const get = (id: string): MediaAsset | undefined => items.peek().find((a) => a.id === id);
  const idsOf = (ids: string | readonly string[]): string[] => (typeof ids === "string" ? [ids] : [...ids]);

  async function patch(ids: readonly string[], fn: (a: MediaAsset) => MediaAsset): Promise<void> {
    await ready;
    const now = Date.now(), changed: MediaAsset[] = [];
    for (const id of ids) { const a = get(id); if (a) changed.push({ ...fn(a), id: a.id, updated: now }); }
    if (!changed.length) return;
    await assets.putMany(changed.map(stored));
    const by = new Map(changed.map((a) => [a.id, a]));
    items.set(items.peek().map((x) => by.get(x.id) ?? x));
  }

  const lib: MediaLibrary = {
    items, folders, tags, loading,
    async add(file, meta = {}) {
      await ready;
      const info = await probe(file);
      const type = file.type || info.type || "application/octet-stream";
      const kind = meta.kind ?? info.kind ?? kindOfType(type);
      if (!kind) throw merr("M3112", globalThis.__MARCH_DEV__ !== false && `the file is not an image, video or sound (${type || "unknown type"}). Fix: accept only media files (accept="image/*,video/*,audio/*"), or pass meta.kind`);
      const thumb = await thumbnail(file, { size: opts.thumbSize ?? 320 }).catch(() => null);
      // perceptual hash of the picture (a video's: of its thumbnail frame); a sound's: of its bytes
      const hash = meta.hash ?? (kind === "audio" ? await contentHash(file) : await dhash(kind === "image" ? file : thumb ?? file).catch(() => null) ?? undefined);
      const now = Date.now(), id = meta.id ?? newId();
      const asset: MediaAsset = {
        name: (file as File).name || `${kind}-${new Date(now).toISOString().slice(0, 10)}`,
        size: file.size, width: info.width, height: info.height, duration: info.duration,
        created: now, ...meta,
        id, kind, type, hash, folder: normFolder(meta.folder), tags: [...new Set(meta.tags ?? [])], updated: now, thumb: undefined,
      };
      await db.tx(["assets", "files", "thumbs"], async (t) => {
        await t.assets!.put(asset);
        await t.files!.put(file, id);
        if (thumb) await t.thumbs!.put(thumb, id);
      });
      const shown = { ...asset, thumb: thumbUrl(id, thumb) ?? meta.thumb };
      items.set([shown, ...items.peek().filter((x) => x.id !== id)]);
      return shown;
    },
    get,
    async blob(id) { await ready; return (await files.get(id)) ?? null; },
    async url(id) {
      const have = urls.get(id);
      if (have) return have;
      const b = await lib.blob(id);
      if (!b || !canUrl || disposed) return null;
      const u = URL.createObjectURL(b);
      urls.set(id, u);
      return u;
    },
    update: (id, p) => patch([id], (a) => ({ ...a, ...p, ...(p.folder != null ? { folder: normFolder(p.folder) } : {}), thumb: a.thumb })),
    async remove(ids) {
      await ready;
      const list = idsOf(ids);
      await db.tx(["assets", "files", "thumbs"], async (t) => { for (const id of list) { await t.assets!.delete(id); await t.files!.delete(id); await t.thumbs!.delete(id); } });
      for (const id of list) { revoke(id); revoke(`thumb:${id}`); }
      const drop = new Set(list);
      items.set(items.peek().filter((a) => !drop.has(a.id)));
    },
    move: (ids, folder) => patch(ids, (a) => ({ ...a, folder: normFolder(folder) })),
    tag: (ids, add, remove = []) => patch(ids, (a) => ({ ...a, tags: [...new Set([...a.tags, ...add])].filter((x) => !remove.includes(x)) })),
    async addFolder(path) {
      await ready;
      const p = normFolder(path);
      if (p === "/" || extra.peek().includes(p)) return;
      await folderStore.put({ path: p });
      extra.set([...extra.peek(), p]);
    },
    async renameFolder(from, to) {
      await ready;
      const a = normFolder(from), b = normFolder(to);
      if (a === "/" || a === b) return;
      const moved = (p: string): string => (p === a ? b : p.startsWith(`${a}/`) ? b + p.slice(a.length) : p);
      const fs = extra.peek().map(moved);
      await db.tx(["folders"], async (t) => { for (const p of extra.peek()) if (moved(p) !== p) { await t.folders!.delete(p); await t.folders!.put({ path: moved(p) }); } });
      extra.set([...new Set(fs)]);
      await patch(items.peek().filter((x) => moved(x.folder) !== x.folder).map((x) => x.id), (x) => ({ ...x, folder: moved(x.folder) }));
    },
    async removeFolder(path) {
      // the folder goes; what was in it (sub-folders too) moves up to its parent
      await ready;
      const p = normFolder(path);
      if (p === "/") return;
      const parent = p.slice(0, p.lastIndexOf("/")) || "/";
      const gone = extra.peek().filter((x) => inFolder(x, p, true));
      await db.tx(["folders"], async (t) => { for (const x of gone) await t.folders!.delete(x); });
      extra.set(extra.peek().filter((x) => !gone.includes(x)));
      await patch(items.peek().filter((x) => inFolder(x.folder, p, true)).map((x) => x.id), (x) => ({ ...x, folder: parent }));
    },
    search(query, f = {}) {
      const ks = kinds(f.kind), root = f.folder != null ? normFolder(f.folder) : null;
      const list = items().filter((a) => (!ks || ks.includes(a.kind)) && (root == null || inFolder(a.folder, root, !!f.deep))
        && (!f.tags?.length || f.tags.every((t) => a.tags.includes(t))) && (f.starred == null || !!a.starred === f.starred));
      if (!query.trim()) return list;
      return rank(query, list, (a) => ({ title: a.name, keywords: [...a.tags, a.folder.split("/").filter(Boolean).join(" "), a.source?.from ?? ""] })).map((r) => r.item);
    },
    duplicates: (threshold = 6) => groupDuplicates(items(), threshold, (a) => a.kind === "audio"),
    async pick(o: PickOptions = {}) {
      const m = await import("../components/library/media-library/index.ts") as unknown as { openMediaPicker(l: MediaLibrary, o: PickOptions): Promise<MediaAsset[]> };
      return m.openMediaPicker(lib, o);
    },
    async sync(ids) {
      const to = opts.storage;
      if (!to) return;
      await ready;
      const { uploads } = await import("../managers/upload/index.ts");
      const list = ids ? ids.map(get).filter((a): a is MediaAsset => !!a) : items.peek().filter((a) => !a.remote);
      await Promise.all(list.map(async (a) => {
        const b = await lib.blob(a.id);
        if (!b) return;
        const key = opts.keyOf?.(a) ?? `media/${a.id}/${a.name}`;
        const obj = await uploads().upload(b, { to, key, name: a.name, contentType: a.type }).done;
        await lib.update(a.id, { remote: { key: obj.key, url: obj.url ?? to.publicUrl?.(obj.key) } });
      }));
    },
    dispose() {
      disposed = true;
      for (const u of urls.values()) URL.revokeObjectURL(u);
      urls.clear();
      db.close();
    },
  };
  return lib;
}

let shared: MediaLibrary | null = null;
/** The app's shared library (IndexedDB "march-media"), made on first call. */
export function mediaLibrary(): MediaLibrary { return (shared ??= createMediaLibrary()); }
/** Forget the shared library (its object URLs are revoked); the next mediaLibrary() opens it again. */
export function disposeMediaLibrary(): void { shared?.dispose(); shared = null; }
