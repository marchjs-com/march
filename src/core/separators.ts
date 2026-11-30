// Decimal and group separators of a locale (Intl number parts), cached: shared by forms (number fields) and motion/text.
const cache = new Map<string | undefined, { dec: string; grp: string }>();
/** Decimal and group separators for a locale. */
export function separators(loc: string | undefined): { dec: string; grp: string } {
  let s = cache.get(loc);
  if (!s) {
    let dec = ".", grp = ",";
    try {
      for (const p of new Intl.NumberFormat(loc).formatToParts(12345.6)) { if (p.type === "decimal") dec = p.value; if (p.type === "group") grp = p.value; }
    } catch { /* unknown locale */ }
    cache.set(loc, (s = { dec, grp }));
  }
  return s;
}
