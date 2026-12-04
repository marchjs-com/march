// Tab- and comma-separated text, as spreadsheets put it on the clipboard and in files: quoted fields with "" for a
// quote, line breaks inside quotes kept.   toDelimited([["a", "b,c"]], ",") → 'a,"b,c"'   parseDelimited("a\tb\n1\t2")

/** Rows of fields as text; a field with the separator, a quote or a line break is quoted. */
export function toDelimited(rows: readonly (readonly string[])[], sep: "\t" | "," | ";" = "\t"): string {
  const q = (s: string): string => (s.includes(sep) || s.includes("\"") || /[\r\n]/.test(s) ? `"${s.replace(/"/g, "\"\"")}"` : s);
  return rows.map((r) => r.map(q).join(sep)).join("\r\n");
}

/** Text with separated fields → rows of fields. A last empty line is dropped. */
export function parseDelimited(text: string, sep: "\t" | "," | ";" = "\t"): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", i = 0, quoted = false;
  while (i < text.length) {
    const ch = text[i] as string;
    if (quoted) {
      if (ch === "\"") { if (text[i + 1] === "\"") { field += "\""; i += 2; continue; } quoted = false; i++; continue; }
      field += ch; i++; continue;
    }
    if (ch === "\"" && field === "") { quoted = true; i++; continue; }
    if (ch === sep) { row.push(field); field = ""; i++; continue; }
    if (ch === "\r" || ch === "\n") {
      row.push(field); rows.push(row); row = []; field = "";
      i += ch === "\r" && text[i + 1] === "\n" ? 2 : 1;
      continue;
    }
    field += ch; i++;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows;
}
