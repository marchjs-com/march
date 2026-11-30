`createVault` gives you an encrypted store for secrets in the browser: API keys, tokens, private notes. The person
chooses one passphrase; everything you put in the vault is encrypted with keys derived from it and saved in IndexedDB.
On disk there is only ciphertext, and even the names of the entries are hidden. The keys live in memory only, and they
disappear when the browser closes, the vault is locked, or the person has been away for a while (15 minutes by
default). It uses only the browser's WebCrypto, so it needs `https` or `localhost`.

## When to use

- An app where people bring their own key (an AI provider key, a Git token) and you must not keep it in plain
  `localStorage`: **createVault**.
- Settings that are not secret (theme, language): `localStorage` or `march/db`.
- Secrets that must reach a server: this is not a replacement for server-side secret storage; the vault protects data
  at rest in the person's browser.

## How it works

A vault has a **state**, a signal accessor `vault.state()`: `"loading"` (reading the disk), `"new"` (no vault yet:
call `create`), `"locked"` (exists: call `unlock`) and `"unlocked"` (read and write). Drive your UI from it.

- `create(passphrase, { hint })` makes the vault and opens it. It throws `VaultError` with code `"exists"`, `"short"`
  (shorter than `minLength`) or `"hint"` (the hint gives the passphrase away).
- `unlock(passphrase)` resolves `true`, or `false` for a wrong passphrase. The passphrase is checked even when the keys
  are already in memory (the vault is open), so a wrong one returns `false` then too. After three wrong tries each next try must
  wait longer (1 s, 2 s, 4 s … up to 5 minutes, see `unlockDelay`); during the wait it throws `VaultError` `"wait"`.
  The count is kept on disk, so reloading does not reset it. `vault.waitMs()` is a live countdown for the form.
- `set(name, value)`, `get(name)`, `has(name)`, `remove(name)`, `names(prefix?)` store any JSON-serializable value
  under a name. They throw `VaultError` `"locked"` while locked. Each use postpones the auto-lock.
- `value(name)` returns an accessor that is always current: `undefined` while locked or missing, and it re-reads when
  anything is written, locked, unlocked or changed in another tab. Use it in components.
- `lock()` forgets the keys here and in the other tabs. `touch()` counts as activity. `changePassphrase(current,
  next)` re-wraps the keys (data is not re-encrypted). `reset()` deletes everything: there is no other way back from
  a forgotten passphrase.
- `info()` is what may be shown before unlocking: the hint and, when `rememberLength` is on, the passphrase's length
  (so a form can submit the moment that many characters are typed; it tells an attacker with the disk only the length).

Calls with the same `name` return the **same** vault object; options of later calls are ignored.

## Options

- `name` — default `"march"`; one database per name.
- `autoLock` — ms without use before locking, default `900000` (15 minutes); `0` never. Clicks and key presses on the
  page count as use.
- `iterations` — PBKDF2 rounds for a **new** vault, default 600 000 (an existing vault keeps its own).
- `minLength` — shortest passphrase, default 10, counted in characters the way `passLength` counts them (NFC code points:
  an emoji or an accented letter is 1).
- `shareTabs` — default `true`: a new tab gets the keys from an unlocked tab of the same browser, so the person types
  the passphrase once. `false` for every tab to ask on its own.
- `memory` — keep data in memory only (tests). `rememberLength` — default `true`.

## Example

```tsx
import { createVault, VaultError } from "march/vault";
import { Button, Input } from "march/ui";

const vault = createVault();
const apiKey = vault.value<{ key: string }>("ai:anthropic"); // live; undefined while locked

export function KeyScreen() {
  let $pass = "";
  let $error = "";
  const submit = async () => {
    try {
      if (vault.state() === "new") await vault.create($pass);
      else if (!(await vault.unlock($pass))) $error = "Wrong passphrase";
    } catch (e) {
      $error = e instanceof VaultError ? e.message : "Something went wrong";
    }
  };
  return (
    <div>
      <Input type="password" value={$pass} on:input={(e: Event) => ($pass = (e.target as HTMLInputElement).value)} />
      <Button variant="primary" on:click={submit}>{vault.state() === "new" ? "Create vault" : "Unlock"}</Button>
      <p>{$error}</p>
      <p>{apiKey() ? "Key stored" : "No key yet"}</p>
    </div>
  );
}
```

## Common mistakes

- Reading `get()` without checking `state()`: it throws `"locked"`. Use `value()` in views.
- Believing a wrong `unlock` throws: it returns `false`; only the slow-down throws.
- Putting the passphrase, or something close to it, in the hint (it is refused).
- Forgetting that `reset()` is irreversible.
