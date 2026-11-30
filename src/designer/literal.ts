// Reads a JavaScript literal written in code (`"x"`, `12`, `true`, `[1, "a"]`, `{ label: "Kaydet", size: 2 }`) into a
// value, without running anything (no eval: CSP-safe). What is not a plain literal (a variable, a call, a function)
// gives { ok: false }, and the caller treats it as code it cannot show.

export type LiteralResult = { ok: true; value: unknown } | { ok: false };

/** The value of a literal's code, or { ok: false }. */
export function literalValue(code: string): LiteralResult {
  let i = 0;
  const s = code;
  const ws = (): void => { while (i < s.length && /\s/.test(s[i]!)) i++; };
  const fail = (): never => { throw FAIL; };
  const str = (): string => {
    const q = s[i++]!;
    let out = "";
    while (i < s.length && s[i] !== q) {
      if (s[i] === "\\") {
        const c = s[++i]!;
        i++;
        if (c === "n") out += "\n"; else if (c === "t") out += "\t"; else if (c === "u") { out += String.fromCharCode(parseInt(s.slice(i, i + 4), 16)); i += 4; } else out += c;
        continue;
      }
      if (q !== "`" && s[i] === "\n") fail();
      if (q === "`" && s[i] === "$" && s[i + 1] === "{") fail();
      out += s[i++];
    }
    if (s[i] !== q) fail();
    i++;
    return out;
  };
  const value = (): unknown => {
    ws();
    const c = s[i];
    if (c === "\"" || c === "'" || c === "`") return str();
    if (c === "[") {
      i++; const arr: unknown[] = [];
      for (;;) { ws(); if (s[i] === "]") { i++; return arr; } arr.push(value()); ws(); if (s[i] === ",") i++; else if (s[i] !== "]") fail(); }
    }
    if (c === "{") {
      i++; const obj: Record<string, unknown> = {};
      for (;;) {
        ws();
        if (s[i] === "}") { i++; return obj; }
        let key: string;
        if (s[i] === "\"" || s[i] === "'") key = str();
        else { const m = /^[A-Za-z_$][\w$]*/.exec(s.slice(i)); if (!m) fail(); key = m![0]; i += key.length; }
        ws();
        if (s[i] !== ":") fail();
        i++;
        obj[key] = value();
        ws();
        if (s[i] === ",") i++; else if (s[i] !== "}") fail();
      }
    }
    const m = /^(-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|true|false|null|undefined)(?![\w$])/.exec(s.slice(i));
    if (!m) fail();
    i += m![0].length;
    const w = m![0];
    return w === "true" ? true : w === "false" ? false : w === "null" ? null : w === "undefined" ? undefined : Number(w);
  };
  try {
    const v = value();
    ws();
    return i === s.length ? { ok: true, value: v } : { ok: false };
  } catch (e) {
    if (e === FAIL) return { ok: false };
    throw e;
  }
}
const FAIL = new Error("not a literal");
