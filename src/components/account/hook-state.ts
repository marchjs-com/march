// The state of hook calls in the account components (AccountSwitcher, InviteMembers, ProfileCompletion): every action
// is a hook prop that may return a promise. One small keyed record says which call is running ("busy") and which one
// failed with what message, so each button shows a spinner while its own promise runs and the error next to it after.
// UI only: the hooks do the work; nothing here stores, sends or logs anything.
import { signal } from "../../core/reactive.ts";
import { errorText } from "../../ui/format.ts";

/** Busy and error state of keyed hook calls. */
export interface HookState {
  /** Is the call under this key running? (reactive) */
  busy(key: string): boolean;
  /** Is any call running? (reactive) */
  any(): boolean;
  /** The message of the last failure under this key, or null (reactive). */
  error(key: string): string | null;
  /** Forget the failure under this key. */
  clear(key: string): void;
  /**
   * Run `fn` under `key`: busy until its promise settles; a throw or a rejection is kept as the key's error. Resolves
   * with `{ ok, value }`; a second call under a busy key does nothing (`ok: false`, `skipped`).
   */
  run<T>(key: string, fn: () => T | Promise<T>): Promise<{ ok: boolean; value?: T; skipped?: boolean }>;
}

/** A new keyed busy / error record. `fallback` writes the message of an error that has none. */
export function hookState(fallback: () => string): HookState {
  const busy = signal<ReadonlySet<string>>(new Set());
  const errors = signal<Readonly<Record<string, string>>>({});
  const setBusy = (key: string, on: boolean): void => {
    const next = new Set(busy.peek());
    if (on) next.add(key); else next.delete(key);
    busy.set(next);
  };
  const setError = (key: string, msg: string | null): void => {
    const next = { ...errors.peek() };
    if (msg == null) delete next[key]; else next[key] = msg;
    errors.set(next);
  };
  return {
    busy: (key) => busy().has(key),
    any: () => busy().size > 0,
    error: (key) => errors()[key] ?? null,
    clear: (key) => { if (key in errors.peek()) setError(key, null); },
    async run(key, fn) {
      if (busy.peek().has(key)) return { ok: false, skipped: true };
      if (key in errors.peek()) setError(key, null);
      setBusy(key, true);
      try {
        const value = await fn();
        return { ok: true, value };
      } catch (e) {
        setError(key, errorText(e) || fallback());
        return { ok: false };
      } finally {
        setBusy(key, false);
      }
    },
  };
}
