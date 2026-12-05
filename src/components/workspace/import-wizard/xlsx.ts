// ImportWizard's Excel reader (loaded only when an .xlsx file is chosen, so CSV imports never download it). An .xlsx
// file is a zip of XML parts: this reads the zip's central directory, inflates the entries it needs with the
// browser's DecompressionStream ("deflate-raw"; no library), and turns the first worksheet into rows of cell texts
// (shared strings, inline strings, numbers, booleans). Dates stay serial day numbers: the schema's date fields read them.

interface Entry { name: string; method: number; size: number; offset: number }

const u16 = (b: Uint8Array, i: number): number => (b[i] as number) | ((b[i + 1] as number) << 8);
const u32 = (b: Uint8Array, i: number): number => (u16(b, i) | (u16(b, i + 2) << 16)) >>> 0;

/** The entries of a zip archive, from its central directory. */
export function zipEntries(b: Uint8Array): Entry[] {
  let end = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65_557); i--) if (u32(b, i) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error("not a zip file");
  const count = u16(b, end + 10);
  let p = u32(b, end + 16);
  const out: Entry[] = [];
  const dec = new TextDecoder();
  for (let n = 0; n < count && u32(b, p) === 0x02014b50; n++) {
    const method = u16(b, p + 10), size = u32(b, p + 20), nameLen = u16(b, p + 28), extra = u16(b, p + 30), note = u16(b, p + 32), local = u32(b, p + 42);
    out.push({ name: dec.decode(b.subarray(p + 46, p + 46 + nameLen)), method, size, offset: local });
    p += 46 + nameLen + extra + note;
  }
  return out;
}

/** The bytes of one entry, inflated. */
async function entryBytes(b: Uint8Array, e: Entry): Promise<Uint8Array> {
  const start = e.offset + 30 + u16(b, e.offset + 26) + u16(b, e.offset + 28);
  const raw = b.subarray(start, start + e.size);
  if (e.method === 0) return raw;
  if (e.method !== 8 || typeof DecompressionStream === "undefined") throw new Error("unsupported compression");
  const stream = new Blob([raw as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'" };
/** XML text → plain text (the five entities and numeric references). */
export const xmlText = (s: string): string => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, k: string) =>
  k[0] === "#" ? String.fromCodePoint(k[1] === "x" || k[1] === "X" ? parseInt(k.slice(2), 16) : +k.slice(1)) : ENT[k] ?? m);
/** The text of every <t> inside a fragment (rich text runs joined). */
const texts = (frag: string): string => [...frag.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => xmlText(m[1] ?? "")).join("");

/** "BC12" → column index 54. */
export function columnIndex(ref: string): number {
  let n = 0;
  for (const ch of ref.replace(/\d+$/, "").toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/** A worksheet's XML and the shared strings → rows of cell texts (gaps filled with ""). */
export function sheetRows(sheet: string, shared: readonly string[]): string[][] {
  const rows: string[][] = [];
  for (const rm of sheet.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const row: string[] = [];
    for (const cm of (rm[1] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1] ?? "", body = cm[2] ?? "";
      const ref = /\br="([A-Z]+\d+)"/.exec(attrs)?.[1];
      const type = /\bt="(\w+)"/.exec(attrs)?.[1];
      const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
      const text = type === "s" ? shared[Number(v)] ?? "" : type === "inlineStr" ? texts(body) : type === "b" ? (v === "1" ? "TRUE" : "FALSE") : xmlText(v ?? "");
      const at = ref ? columnIndex(ref) : row.length;
      while (row.length < at) row.push("");
      row[at] = text;
    }
    rows.push(row);
  }
  while (rows.length && rows[rows.length - 1]!.every((c) => !c)) rows.pop();
  const width = Math.max(0, ...rows.map((r) => r.length));
  for (const r of rows) while (r.length < width) r.push("");
  return rows;
}

/** An .xlsx file → the rows of its first worksheet. */
export async function readXlsx(data: ArrayBuffer | Uint8Array): Promise<string[][]> {
  const b = data instanceof Uint8Array ? data : new Uint8Array(data);
  const entries = zipEntries(b), dec = new TextDecoder();
  const text = async (name: string): Promise<string | null> => { const e = entries.find((x) => x.name === name); return e ? dec.decode(await entryBytes(b, e)) : null; };
  const sst = await text("xl/sharedStrings.xml");
  const shared = sst ? [...sst.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1] ?? "")) : [];
  const sheets = entries.map((e) => e.name).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a, c) => parseInt(a.slice(19)) - parseInt(c.slice(19)));
  const first = sheets[0];
  if (!first) throw new Error("no worksheet");
  return sheetRows((await text(first)) ?? "", shared);
}
