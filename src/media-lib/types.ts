// The shapes every media module shares (march/media-lib): an asset in the library, the library itself, a storage
// adapter (S3-like, signed URLs) and an upload task. Editors and players depend on these names only; keep them stable.
import type { Accessor } from "../core/reactive.ts";

/** What an asset holds. */
export type MediaKind = "image" | "video" | "audio";

/** One image, video or sound in a library. */
export interface MediaAsset {
  id: string;
  kind: MediaKind;
  name: string;
  /** MIME type ("image/webp", "video/mp4"…). */
  type: string;
  /** Bytes. */
  size: number;
  width?: number | undefined;
  height?: number | undefined;
  /** Seconds (video, audio). */
  duration?: number | undefined;
  /** "/" is the root; "/Trips/2026" a folder inside "/Trips". */
  folder: string;
  tags: string[];
  /** ms since the epoch. */
  created: number;
  updated: number;
  /** Perceptual hash (images, a video's first frame; 16 hex chars) or a content hash (audio): finds duplicates. */
  hash?: string | undefined;
  /** Thumbnail URL (object or data URL). */
  thumb?: string | undefined;
  /** Set once the asset is stored through a StorageAdapter. */
  remote?: { key: string; url?: string | undefined } | undefined;
  /** Where it came from (remix, an editor's output): shown as attribution. */
  source?: { from: string; id?: string | undefined; author?: string | undefined } | undefined;
  /** Starred by the user. */
  starred?: boolean | undefined;
  /** License and copyright (phase 4: tracking and expiry warnings). */
  license?: MediaLicense | undefined;
  /** Where the asset is used (phase 4: usage reports). */
  usage?: MediaUsage[] | undefined;
  /** When and where it was taken, and who is in it (phase 4: smart albums; filled by hooks). */
  taken?: { at?: number | undefined; place?: string | undefined; lat?: number | undefined; lon?: number | undefined; people?: string[] | undefined } | undefined;
}

/** License of an asset. */
export interface MediaLicense {
  /** "CC BY 4.0", "All rights reserved", "Stock (standard)"… */
  name: string;
  url?: string | undefined;
  /** Copyright holder / author. */
  holder?: string | undefined;
  /** Where it was obtained. */
  source?: string | undefined;
  /** ms since the epoch; a warning is shown before it passes. */
  expires?: number | undefined;
  attributionRequired?: boolean | undefined;
}

/** One place an asset is used. */
export interface MediaUsage { where: string; id?: string | undefined; url?: string | undefined; at: number }

/** Narrows a list or a search. */
export interface MediaFilter {
  kind?: MediaKind | readonly MediaKind[] | undefined;
  folder?: string | undefined;
  /** Include assets in sub-folders of `folder` (default false). */
  deep?: boolean | undefined;
  tags?: readonly string[] | undefined;
  starred?: boolean | undefined;
}

/** Options of `library.pick()`: open the library in a dialog and resolve with the chosen assets ([] when closed). */
export interface PickOptions {
  kind?: MediaKind | readonly MediaKind[] | undefined;
  multiple?: boolean | undefined;
  /** Dialog title. */
  title?: string | undefined;
}

/** A library of media: kept in IndexedDB (the default) or in memory, optionally mirrored to remote storage. */
export interface MediaLibrary {
  items: Accessor<MediaAsset[]>;
  /** Every folder path, sorted ("/" first). */
  folders: Accessor<string[]>;
  /** Every tag in use, sorted. */
  tags: Accessor<string[]>;
  /** True until the stored items are read. */
  loading: Accessor<boolean>;
  /** Adds a file: reads its size, dimensions and duration, makes the thumbnail and the hash. */
  add(file: Blob | File, meta?: Partial<MediaAsset>): Promise<MediaAsset>;
  get(id: string): MediaAsset | undefined;
  blob(id: string): Promise<Blob | null>;
  /** An object URL for the asset's file (revoked when the library is disposed or the asset removed). */
  url(id: string): Promise<string | null>;
  update(id: string, patch: Partial<MediaAsset>): Promise<void>;
  remove(ids: string | readonly string[]): Promise<void>;
  move(ids: readonly string[], folder: string): Promise<void>;
  tag(ids: readonly string[], add: readonly string[], remove?: readonly string[]): Promise<void>;
  addFolder(path: string): Promise<void>;
  renameFolder(from: string, to: string): Promise<void>;
  removeFolder(path: string): Promise<void>;
  /** Folded (Turkish-safe) fuzzy search over name, tags and folder, best first. */
  search(query: string, filter?: MediaFilter): MediaAsset[];
  /** Groups of near-identical assets (perceptual hash distance ≤ `threshold`, default 6 of 64 bits). */
  duplicates(threshold?: number): MediaAsset[][];
  /** Opens the library in a dialog to choose assets. */
  pick(opts?: PickOptions): Promise<MediaAsset[]>;
  /** Uploads assets to the remote storage the library was given (no-op without one). */
  sync?(ids?: readonly string[]): Promise<void>;
  dispose(): void;
}

/** Progress of a transfer. */
export interface TransferProgress { loaded: number; total: number }

/** Options of a storage write. */
export interface PutOptions {
  contentType?: string | undefined;
  onProgress?: ((p: TransferProgress) => void) | undefined;
  signal?: AbortSignal | undefined;
  /** Bytes per part for multipart uploads (default: one request below 8 MB, 8 MB parts above). */
  partSize?: number | undefined;
  metadata?: Record<string, string> | undefined;
  /** Multipart: called after each finished part with the state to resume from (the upload manager keeps it). */
  onPart?: ((state: MultipartState) => void) | undefined;
  /** Multipart: continue an upload that stopped (paused, network lost) from its next part. */
  resume?: MultipartState | undefined;
}

/** Where a multipart upload is: its upload id, the size of a part and the parts already stored. */
export interface MultipartState { uploadId: string; partSize: number; parts: { part: number; etag?: string | undefined }[] }

/** An object in remote storage. */
export interface StoredObject { key: string; size: number; type?: string | undefined; updated?: number | undefined; url?: string | undefined }

/** S3-like storage: the app's server signs, the browser talks to the bucket / CDN. Never holds secret keys. */
export interface StorageAdapter {
  name: string;
  put(key: string, body: Blob, opts?: PutOptions): Promise<StoredObject>;
  get(key: string, opts?: { signal?: AbortSignal | undefined; onProgress?: ((p: TransferProgress) => void) | undefined }): Promise<Blob>;
  delete(key: string): Promise<void>;
  list(prefix?: string): Promise<StoredObject[]>;
  /** A time-limited URL to read (or write, with `method: "PUT"`) the object. */
  signedUrl(key: string, opts?: { method?: "GET" | "PUT" | undefined; expires?: number | undefined; contentType?: string | undefined }): Promise<string>;
  /** The public / CDN URL of a key, optionally with image transforms (width, format…). */
  publicUrl?(key: string, transforms?: Record<string, string | number>): string;
}

/** State of an upload task. */
export type UploadState = "queued" | "uploading" | "paused" | "done" | "error" | "canceled";
