// `march why <code>`: what an error code means, why March has the rule, the exact fix, and a bad / good example.
//   march why M2003            march why 2003            march why "March M2003: …"  (codes found in a pasted message)
//   march why --all [--json]   the whole catalog          --json: one JSON object on stdout
import { ERRORS, explain, codesIn } from "../errors/catalog.js";

const C = process.stdout.isTTY && !process.env.NO_COLOR ? { b: "\x1b[1m", d: "\x1b[90m", r: "\x1b[31m", g: "\x1b[32m", y: "\x1b[33m", x: "\x1b[0m" } : { b: "", d: "", r: "", g: "", y: "", x: "" };
const indent = (s) => s.split("\n").map((l) => `    ${l}`).join("\n");

/** The entries for the codes named or found in `args` (a code, a number, or a pasted message). */
export function lookup(args) {
  const text = args.join(" ");
  const named = [...text.matchAll(/\b[Mm]?([1-6]\d{3})\b/g)].map((m) => `M${m[1]}`);
  const codes = [...new Set([...codesIn(text), ...named])];
  return { found: codes.map(explain).filter(Boolean), unknown: codes.filter((c) => !ERRORS[c]) };
}

export function format(e) {
  const out = [`${C.b}${e.code}${C.x} ${e.title} ${C.d}(${e.area}, ${e.severity}${e.retired ? `, retired in ${e.retired}` : ""})${C.x}`, "",
    `${C.b}What${C.x}  ${e.what}`, `${C.b}Why${C.x}   ${e.why}`, `${C.b}Fix${C.x}   ${e.fix}${e.fixable ? ` ${C.d}(march fix can apply it)${C.x}` : ""}`];
  if (e.bad) out.push("", `${C.r}✖ bad${C.x}`, indent(e.bad));
  if (e.good) out.push("", `${C.g}✔ good${C.x}`, indent(e.good));
  out.push("", `${C.d}${e.docs}${C.x}`);
  return out.join("\n");
}

/** @returns {number} exit code */
export function why(args, { json = false, log = console.log } = {}) {
  if (args.includes("--all")) {
    const all = Object.keys(ERRORS).map(explain);
    if (json) log(JSON.stringify({ count: all.length, errors: all }));
    else for (const e of all) log(`${e.code}  ${e.title}${e.retired ? " (retired)" : ""}`);
    return 0;
  }
  const rest = args.filter((a) => !a.startsWith("--"));
  if (!rest.length) { log(json ? JSON.stringify({ error: "usage: march why <code>" }) : "usage: march why <code>  (e.g. march why M2003, or paste the error message)"); return 2; }
  const { found, unknown } = lookup(rest);
  if (json) { log(JSON.stringify({ errors: found, unknown })); return found.length ? 0 : 1; }
  if (!found.length) { log(`${C.y}no March error code in "${rest.join(" ").slice(0, 80)}"${C.x}  (march why --all lists them)`); return 1; }
  log(found.map(format).join(`\n\n${C.d}${"─".repeat(40)}${C.x}\n\n`));
  for (const u of unknown) log(`${C.y}${u}: not a March error code${C.x}`);
  return 0;
}
