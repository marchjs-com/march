// Errors with a stable code. Every code has an entry in errors/catalog.js (what, why, fix, a bad and a good example),
// is explained by `march why <code>` and has a page at marchjs.com/e/<code>. Codes never change meaning and are never
// reused. The text is "<what>. Fix: <fix>"; the core passes it only in development (call sites guard it with
// `globalThis.__MARCH_DEV__ !== false && "…"`), so a production build keeps the code and the link, not the text.

/** An error with its code: `March M2003: <what>. Fix: <fix> → marchjs.com/e/M2003`; `e.code` is the code. */
export function merr(code: string, text?: string | false, Type: ErrorConstructor = Error): Error & { code: string } {
  const e = new Type(`March ${code}${text ? `: ${text}` : ""} → marchjs.com/e/${code}`) as Error & { code: string };
  e.code = code;
  return e;
}

/** The text of a development warning with its code: DEV.warn(mwarn("M2004", "<what>. Fix: <fix>")). */
export const mwarn = (code: string, text: string): string => `${code}: ${text} → marchjs.com/e/${code}`;

/** bind:<name> got something that is not a signal (h() on components and elements). */
export const noSig = (name: string): Error => merr("M2006", globalThis.__MARCH_DEV__ !== false && `bind:${name} needs a signal. Fix: pass the signal ($variable), not its value`, TypeError);
