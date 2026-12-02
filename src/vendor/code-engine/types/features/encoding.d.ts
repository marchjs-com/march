export type Encoding = {
    name: string;
    bom: boolean;
};
/** Encodings offered in the status bar menu (WHATWG labels). */
export declare const ENCODINGS: string[];
/** Short names for the status bar. */
export declare function encodingLabel(e: Encoding): string;
/**
 * Guesses the encoding of a file and decodes it.
 * `opts.fallback`: the encoding for 8-bit text (default windows-1254).
 */
export declare function decodeBytes(input: Uint8Array | ArrayBuffer, opts?: {
    fallback?: string;
}): {
    text: string;
    encoding: Encoding;
    binary: boolean;
};
/**
 * Encodes text for saving. Characters the encoding cannot hold become "?" and are counted.
 * Multi-byte East Asian encodings can be read but not written by browsers: they are written as UTF-8.
 */
export declare function encodeText(text: string, encoding: Encoding): {
    bytes: Uint8Array;
    lost: number;
    written: string;
};
