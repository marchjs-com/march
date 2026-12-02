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
    createWritable(): Promise<{
        write(d: string): Promise<void>;
        close(): Promise<void>;
    }>;
}
/** The text of a source, read in parts when it can stream. */
export declare function readAll(src: EditorSource): Promise<string>;
/** Text in memory. */
export declare class StringSource implements EditorSource {
    value: string;
    name: string | undefined;
    language: string | undefined;
    readOnly: boolean;
    listeners: Set<() => void>;
    constructor(value: string, o?: {
        name?: string;
        language?: string;
        readOnly?: boolean;
    });
    size(): Promise<number>;
    text(): Promise<string>;
    save(text: string): Promise<void>;
    /** Changes the text from outside (another tab, a collaborator): watchers are told. */
    set(text: string): void;
    watch(onChange: () => void): () => void;
}
/**
 * A file over HTTP. Large files stream in parts of `chunkSize` bytes with Range requests (when the
 * server answers 206; otherwise as one response body, still read as it arrives). Saving sends the
 * text with PUT (or `saveMethod`); `poll` (ms) asks again for the ETag / Last-Modified and reports
 * a change made elsewhere.
 */
export declare class NetworkSource implements EditorSource {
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
    constructor(url: string, o?: {
        name?: string;
        language?: string;
        readOnly?: boolean;
        chunkSize?: number;
        headers?: Record<string, string>;
        saveMethod?: string;
        poll?: number;
        fetch?: typeof fetch;
    });
    /** Size in bytes and whether parts can be asked for (HEAD). */
    size(): Promise<number | null>;
    text(): Promise<string>;
    /** The text in parts. A UTF-8 character cut between two parts is joined by the decoder. */
    stream(): AsyncGenerator<string, void, unknown>;
    save(text: string): Promise<void>;
    watch(onChange: () => void): () => void;
}
/**
 * A local file: a File / Blob (read only, in parts), or a File System Access handle
 * (`showOpenFilePicker`), which can also be written back.
 */
export declare class FileSource implements EditorSource {
    file: Blob | FileHandle;
    handle: FileHandle | null;
    name: string | undefined;
    language: string | undefined;
    readOnly: boolean;
    chunkSize: number;
    constructor(file: Blob | FileHandle, o?: {
        name?: string;
        language?: string;
        chunkSize?: number;
    });
    blob(): Promise<Blob>;
    size(): Promise<number>;
    text(): Promise<string>;
    stream(): AsyncGenerator<string, void, unknown>;
    save(text: string): Promise<void>;
}
/**
 * A base text with patches over it, applied in order: source code with its comments and strings in
 * another language (`ru.patch`), each part from any source. Read-only: the patched text is a view;
 * hunks that no longer fit the base are listed in info() and their lines stay as the base has them.
 */
export declare class PatchedSource implements EditorSource {
    base: EditorSource;
    patches: EditorSource[];
    name: string | undefined;
    language: string | undefined;
    readOnly: boolean;
    maxOffset: number | undefined;
    report: {
        patch: string;
        applied: number;
        failed: {
            line: number;
            header: string;
        }[];
    }[];
    /** lines of the result a patch wrote (for marks in the gutter) */
    changed: number[];
    constructor(base: EditorSource, patches: EditorSource[], o?: {
        name?: string;
        language?: string;
        maxOffset?: number;
    });
    size(): Promise<null>;
    text(): Promise<string>;
    info(): {
        patches: {
            patch: string;
            applied: number;
            failed: {
                line: number;
                header: string;
            }[];
        }[];
        changed: number;
        failed: number;
    };
    /** Base and patches can change elsewhere: any of them reports a change. */
    watch(onChange: () => void): () => void;
}
