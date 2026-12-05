// Reading a zip archive in the browser, without a library: the central directory gives every entry (name, sizes,
// method, date), and one entry's bytes are inflated with the browser's DecompressionStream ("deflate-raw"). ZipViewer
// lists archives with it and ImportWizard reads .xlsx files (a zip of XML parts) with it.
//   const entries = zipEntries(bytes); const text = new TextDecoder().decode(await zipEntryBytes(bytes, entries[0]))

/** One entry of a zip archive. @tr Bir zip arşivinin bir girdisi. */
export interface ZipEntry {
  /** Path inside the archive ("docs/readme.md"; folders end with "/"). */
  name: string;
  /** A folder entry. */
  dir: boolean;
  /** Bytes when unpacked. */
  size: number;
  /** Bytes in the archive. */
  packed: number;
  /** 0 stored, 8 deflate (the two the reader inflates). */
  method: number;
  /** Last change (the archive's local time). */
  modified: Date;
  /** Where its local header starts. */
  offset: number;
}

const u16 = (b: Uint8Array, i: number): number => (b[i] as number) | ((b[i + 1] as number) << 8);
const u32 = (b: Uint8Array, i: number): number => (u16(b, i) | (u16(b, i + 2) << 16)) >>> 0;
const dosDate = (d: number, t: number): Date => new Date(1980 + (d >> 9), ((d >> 5) & 15) - 1, d & 31, t >> 11, (t >> 5) & 63, (t & 31) * 2);

/** The entries of a zip archive, from its central directory (throws "not a zip file"). @tr Bir zip arşivinin girdileri, merkez dizininden ("not a zip file" fırlatır). */
export function zipEntries(b: Uint8Array): ZipEntry[] {
  let end = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65_557); i--) if (u32(b, i) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error("not a zip file");
  const count = u16(b, end + 10);
  let p = u32(b, end + 16);
  const out: ZipEntry[] = [];
  const dec = new TextDecoder();
  for (let n = 0; n < count && u32(b, p) === 0x02014b50; n++) {
    const method = u16(b, p + 10), packed = u32(b, p + 20), size = u32(b, p + 24), nameLen = u16(b, p + 28), extra = u16(b, p + 30), note = u16(b, p + 32);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nameLen));
    out.push({ name, dir: name.endsWith("/"), size, packed, method, modified: dosDate(u16(b, p + 14), u16(b, p + 12)), offset: u32(b, p + 42) });
    p += 46 + nameLen + extra + note;
  }
  return out;
}

/** The bytes of one entry, inflated (stored and deflate entries). @tr Bir girdinin açılmış baytları (saklanmış ve deflate girdiler). */
export async function zipEntryBytes(b: Uint8Array, e: Pick<ZipEntry, "offset" | "packed" | "method">): Promise<Uint8Array> {
  const start = e.offset + 30 + u16(b, e.offset + 26) + u16(b, e.offset + 28);
  const raw = b.subarray(start, start + e.packed);
  if (e.method === 0) return raw;
  if (e.method !== 8 || typeof DecompressionStream === "undefined") throw new Error("unsupported compression");
  const stream = new Blob([raw as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
