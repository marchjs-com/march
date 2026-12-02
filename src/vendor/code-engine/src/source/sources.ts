// Where the text comes from. The editor opens a source (`editor.open(source)`) instead of a string:
// in memory, over the network (HTTP Range: a large file opens with its first part and the rest
// streams in), a local file (File / Blob, or a File System Access handle that can be written back),
// or a base with patches over it (a translation of comments and strings, per language).
//
// Every source has the same small shape (EditorSource); the editor does not know which one it has.
import { applyPatch } from './patch.ts';

/**
 * size: characters or bytes when known (null when not); text: the whole text;
 * stream: the text in parts, in order (large sources open while the rest arrives);
 * save: writes the text back; watch: calls back when the text changed elsewhere (returns a stop function);
 * info: what the source wants to show (a patched source: which hunks did not fit).
 */
export interface EditorSource {
  name?: string;
  language?: string;
  readOnly?: boolean;
  size(): Promise<number | null>;
  text(): Promise<string>;
  stream?: () => AsyncIterable<string>;
  save?: (text: string) => Promise<void>;
  watch?: (onChange: () => void) => () => void;
  info?: () => Record<string, unknown>;
}

/** A File System Access handle (`showOpenFilePicker`): not in the DOM lib, so only what is used here. */
export interface FileHandle {
  getFile(): Promise<File>;
  createWritable(): Promise<{ write(d: string): Promise<void>; close(): Promise<void> }>;
}

/** The text of a source, read in parts when it can stream. */
export async function readAll(src: EditorSource): Promise<string> {
  if (!src.stream) return src.text();
  let out = '';
  for await (const part of src.stream()) out += part;
  return out;
}

/** Text in memory. */
export class StringSource implements EditorSource {
  value: string;
  name: string | undefined;
  language: string | undefined;
  readOnly: boolean;
  listeners: Set<() => void>;
  constructor(value: string, o: { name?: string; language?: string; readOnly?: boolean } = {}) {
    this.value = value;
    this.name = o.name;
    this.language = o.language;
    this.readOnly = o.readOnly ?? false;
    this.listeners = new Set();
  }
  async size() { return this.value.length; }
  async text() { return this.value; }
  async save(text: string) { this.value = text; }
  /** Changes the text from outside (another tab, a collaborator): watchers are told. */
  set(text: string) { this.value = text; for (const f of this.listeners) f(); }
  watch(onChange: () => void) { this.listeners.add(onChange); return () => { this.listeners.delete(onChange); }; }
}

/**
 * A file over HTTP. Large files stream in parts of `chunkSize` bytes with Range requests (when the
 * server answers 206; otherwise as one response body, still read as it arrives). Saving sends the
 * text with PUT (or `saveMethod`); `poll` (ms) asks again for the ETag / Last-Modified and reports
 * a change made elsewhere.
 */
export class NetworkSource implements EditorSource {
  url: string;
  name: string;
  language: string | undefined;
  readOnly: boolean;
  chunkSize: number;
  headers: Record<string, string>;
  saveMethod: string;
  poll: number;
  fetch: typeof fetch;
  version: string | null;
  bytes: number | null;
  ranges: boolean;
  constructor(url: string, o: { name?: string; language?: string; readOnly?: boolean; chunkSize?: number; headers?: Record<string, string>; saveMethod?: string; poll?: number; fetch?: typeof fetch } = {}) {
    this.url = url;
    this.name = o.name ?? decodeURIComponent(url.split('?')[0].split('/').pop() || url);
    this.language = o.language;
    this.readOnly = o.readOnly ?? false;
    this.chunkSize = o.chunkSize ?? 1 << 20;
    this.headers = o.headers ?? {};
    this.saveMethod = o.saveMethod ?? 'PUT';
    this.poll = o.poll ?? 0;
    this.fetch = o.fetch ?? globalThis.fetch.bind(globalThis);
    this.version = null;
    this.bytes = null;
    this.ranges = false;
  }
  /** Size in bytes and whether parts can be asked for (HEAD). */
  async size(): Promise<number | null> {
    if (this.bytes !== null) return this.bytes;
    try {
      const r = await this.fetch(this.url, { method: 'HEAD', headers: this.headers });
      const n = Number(r.headers.get('content-length'));
      this.bytes = Number.isFinite(n) && r.headers.has('content-length') ? n : null;
      this.ranges = /bytes/i.test(r.headers.get('accept-ranges') ?? '');
      this.version = r.headers.get('etag') ?? r.headers.get('last-modified');
    } catch { this.bytes = null; }
    return this.bytes;
  }
  async text() { return readAll(this); }
  /** The text in parts. A UTF-8 character cut between two parts is joined by the decoder. */
  async *stream() {
    await this.size();
    const dec = new TextDecoder();
    if (this.ranges && this.bytes !== null && this.bytes > this.chunkSize) {
      for (let at = 0; at < this.bytes; at += this.chunkSize) {
        const end = Math.min(this.bytes, at + this.chunkSize) - 1;
        const r = await this.fetch(this.url, { headers: { ...this.headers, range: `bytes=${at}-${end}` } });
        if (r.status === 200) { yield dec.decode(new Uint8Array(await r.arrayBuffer()).subarray(at)); return; } // the server ignored Range
        if (!r.ok) throw new Error(`${this.url}: ${r.status}`);
        yield dec.decode(new Uint8Array(await r.arrayBuffer()), { stream: true });
      }
      const rest = dec.decode();
      if (rest) yield rest;
      return;
    }
    const r = await this.fetch(this.url, { headers: this.headers });
    if (!r.ok) throw new Error(`${this.url}: ${r.status}`);
    this.version = r.headers.get('etag') ?? r.headers.get('last-modified') ?? this.version;
    if (!r.body) { yield await r.text(); return; }
    const reader = r.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      yield dec.decode(value, { stream: true });
    }
    const rest = dec.decode();
    if (rest) yield rest;
  }
  async save(text: string) {
    if (this.readOnly) throw new Error(`${this.name}: read-only`);
    const r = await this.fetch(this.url, { method: this.saveMethod, headers: { 'content-type': 'text/plain; charset=utf-8', ...this.headers }, body: text });
    if (!r.ok) throw new Error(`${this.url}: ${r.status}`);
    this.version = r.headers.get('etag') ?? r.headers.get('last-modified') ?? this.version;
    this.bytes = null;
  }
  watch(onChange: () => void) {
    if (!this.poll) return () => {};
    const id = setInterval(async () => {
      const before = this.version;
      this.bytes = null;
      await this.size();
      if (before !== null && this.version !== null && this.version !== before) onChange();
    }, this.poll);
    return () => clearInterval(id);
  }
}

/**
 * A local file: a File / Blob (read only, in parts), or a File System Access handle
 * (`showOpenFilePicker`), which can also be written back.
 */
export class FileSource implements EditorSource {
  file: Blob | FileHandle;
  handle: FileHandle | null;
  name: string | undefined;
  language: string | undefined;
  readOnly: boolean;
  chunkSize: number;
  constructor(file: Blob | FileHandle, o: { name?: string; language?: string; chunkSize?: number } = {}) {
    this.file = file;
    this.handle = 'getFile' in file ? file : null;
    this.name = o.name ?? ('name' in file ? String(file.name) : undefined);
    this.language = o.language;
    this.readOnly = !this.handle;
    this.chunkSize = o.chunkSize ?? 4 << 20;
  }
  async blob(): Promise<Blob> { return this.handle ? this.handle.getFile() : (this.file as Blob); }
  async size() { return (await this.blob()).size; }
  async text() { return readAll(this); }
  async *stream() {
    const b = await this.blob(), dec = new TextDecoder();
    for (let at = 0; at < b.size; at += this.chunkSize) yield dec.decode(new Uint8Array(await b.slice(at, at + this.chunkSize).arrayBuffer()), { stream: true });
    const rest = dec.decode();
    if (rest) yield rest;
  }
  async save(text: string) {
    if (!this.handle) throw new Error(`${this.name ?? 'file'}: read-only (no file handle)`);
    const w = await this.handle.createWritable();
    await w.write(text);
    await w.close();
  }
}

/**
 * A base text with patches over it, applied in order: source code with its comments and strings in
 * another language (`ru.patch`), each part from any source. Read-only: the patched text is a view;
 * hunks that no longer fit the base are listed in info() and their lines stay as the base has them.
 */
export class PatchedSource implements EditorSource {
  base: EditorSource;
  patches: EditorSource[];
  name: string | undefined;
  language: string | undefined;
  readOnly: boolean;
  maxOffset: number | undefined;
  report: { patch: string; applied: number; failed: { line: number; header: string }[] }[];
  /** lines of the result a patch wrote (for marks in the gutter) */
  changed: number[];
  constructor(base: EditorSource, patches: EditorSource[], o: { name?: string; language?: string; maxOffset?: number } = {}) {
    this.base = base;
    this.patches = patches;
    this.name = o.name ?? base.name;
    this.language = o.language ?? base.language;
    this.readOnly = true;
    this.maxOffset = o.maxOffset;
    this.report = [];
    this.changed = [];
  }
  async size() { return null; }
  async text() {
    let text = await readAll(this.base);
    this.report = [];
    const changed = new Set<number>();
    for (const p of this.patches) {
      const r = applyPatch(text, await readAll(p), { maxOffset: this.maxOffset });
      // Lines changed by an earlier patch keep their mark where later patches moved them: the later
      // patch's own changes are added, earlier marks are kept as they are (patches rarely overlap).
      text = r.text;
      for (const l of r.changed) changed.add(l);
      this.report.push({ patch: p.name ?? '', applied: r.applied, failed: r.failed.map((f) => ({ line: f.hunk.oldStart, header: f.hunk.header })) });
    }
    this.changed = [...changed].sort((a, b) => a - b);
    return text;
  }
  info() { return { patches: this.report, changed: this.changed.length, failed: this.report.reduce((n, r) => n + r.failed.length, 0) }; }
  /** Base and patches can change elsewhere: any of them reports a change. */
  watch(onChange: () => void) {
    const stops = [this.base, ...this.patches].map((s) => s.watch?.(onChange) ?? (() => {}));
    return () => { for (const s of stops) s(); };
  }
}
