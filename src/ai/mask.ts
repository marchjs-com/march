// march/ai/mask — personal data out of what goes to a model or into a log: e-mail addresses, phone numbers, card
// numbers (Luhn-checked), IBANs, Turkish identity numbers (checksum) in text; secrets by their field names in data.
//
//   import { maskText, maskData } from "march/ai/mask";
//   maskText("Write to ali@example.com, 0532 123 45 67")   // "Write to [email], [phone]"
//   maskData({ name: "Ali", password: "x", note: "card 4111 1111 1111 1111" })
//     // { name: "Ali", password: "[hidden]", note: "card [card]" }
//   maskText(s, { keep: ["email"], label: (kind) => "•••" })

/** The kinds of personal data maskText finds. */
export type MaskKind = "email" | "phone" | "card" | "iban" | "id";
export interface MaskOptions {
  /** Kinds left as they are (an app that shows e-mail addresses to its own agent on purpose). */
  keep?: readonly MaskKind[];
  /** What replaces a match (default "[email]", "[phone]"…). */
  label?: (kind: MaskKind) => string;
  /** More patterns to mask (each match becomes label("id")). */
  extra?: readonly RegExp[];
}
export interface MaskDataOptions extends MaskOptions {
  /** Field names whose values are hidden whole, besides the built-in ones (password, token, secret, key, card, iban…). */
  keys?: RegExp | readonly string[];
  /** What a hidden field becomes (default "[hidden]"). */
  hidden?: string;
  /** How deep objects are walked (default 6; deeper parts become "[…]"). */
  depth?: number;
}

const luhn = (digits: string): boolean => {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = +digits[digits.length - 1 - i]!;
    if (i % 2) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
};
// a Turkish identity number: 11 digits, not starting with 0, two check digits
const tckn = (d: string): boolean => {
  if (!/^[1-9]\d{10}$/.test(d)) return false;
  const n = [...d].map(Number), odd = n[0]! + n[2]! + n[4]! + n[6]! + n[8]!, even = n[1]! + n[3]! + n[5]! + n[7]!;
  return ((odd * 7 - even) % 10 + 10) % 10 === n[9] && n.slice(0, 10).reduce((a, b) => a + b, 0) % 10 === n[10];
};
const RULES: [MaskKind, RegExp, ((m: string) => boolean)?][] = [
  ["email", /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu],
  ["iban", /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){2,7}(?:[ ]?[A-Z0-9]{1,4})?\b/g],
  ["card", /\b\d(?:[ -]?\d){12,18}\b/g, (m) => luhn(m.replace(/\D/g, ""))],
  ["id", /\b\d{11}\b/g, (m) => tckn(m)],
  // a phone number: 10–15 digits with spaces, dashes, dots or brackets, an optional + in front
  ["phone", /(?:\+|\b)\d[\d ().-]{8,18}\d\b/g, (m) => { const n = m.replace(/\D/g, "").length; return n >= 10 && n <= 15; }],
];
const defaultLabel = (k: MaskKind): string => `[${k}]`;

/** Text with the personal data in it masked: e-mail, phone, card (Luhn), IBAN, Turkish identity number. */
export function maskText(text: string, o: MaskOptions = {}): string {
  const label = o.label ?? defaultLabel;
  let out = text;
  for (const [kind, re, ok] of RULES) {
    if (o.keep?.includes(kind)) continue;
    out = out.replace(re, (m) => (!ok || ok(m) ? label(kind) : m));
  }
  for (const re of o.extra ?? []) out = out.replace(new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`), label("id"));
  return out;
}

/** Field names that hold secrets or personal numbers: their values are hidden whole. */
export const SECRET_KEYS = /password|passphrase|passwd|secret|token|apikey|privatekey|authorization|cookie|sessionid|cardnumber|creditcard|^card$|cvc|cvv|iban|ssn|tckn|kimlik|^otp|^pin$|signature/i;
// "api_key", "apiKey", "API-Key" → "apikey": the rule reads names without separators

/** Data (objects, arrays, text) with secrets hidden by field name and personal data masked in its text. Never changes the input. */
export function maskData<T>(value: T, o: MaskDataOptions = {}): T {
  const hidden = o.hidden ?? "[hidden]", depth = o.depth ?? 6;
  const extra = o.keys instanceof RegExp ? o.keys : o.keys?.length ? new RegExp(`^(${o.keys.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})$`, "i") : null;
  const secret = (k: string): boolean => SECRET_KEYS.test(k.replace(/[-_\s.]/g, "")) || !!extra?.test(k);
  const seen = new WeakSet<object>();
  const walk = (v: unknown, d: number): unknown => {
    if (typeof v === "string") return maskText(v, o);
    if (!v || typeof v !== "object") return v;
    if (seen.has(v) || d > depth) return "[…]";
    seen.add(v);
    if (Array.isArray(v)) return v.map((x) => walk(x, d + 1));
    if (v instanceof Date) return v.toISOString();
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) out[k] = secret(k) && x != null && x !== "" ? hidden : walk(x, d + 1);
    return out;
  };
  return walk(value, 0) as T;
}
