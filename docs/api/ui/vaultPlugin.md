`vaultPlugin(options?)` adds an **encrypted vault for secrets** to an `AppUI`, plus an **AI keys** panel where a person
stores one API key per AI provider. It is the foundation of `aiPlugin`: the AI chat reads its keys from this vault.

## When to use

- Your IDE lets people bring their own AI key (Claude, ChatGPT, Gemini, DeepSeek, Kimi, Mistral, Groq, OpenRouter,
  Meta, a local model...) and you do not want to store keys in plain text or on your server.
- Add it before `aiPlugin`: `aiPlugin` declares `requires: ["march.vault"]` and waits for it.
- You need the vault alone (to keep other secrets): use `march/vault`'s `createVault` directly.

## How it works

The plugin has the id `march.vault`. On activate it makes a vault with `createVault(options)` and the AI key store
`aiKeys(vault)` on top of it, then:

- provides the `"vault"` service: `{ vault, keys, version }`. `version()` is a number bumped whenever a key or choice
  changes, so other panels can refresh;
- registers a command **"Lock the vault"** (group "AI"), available only while the vault is unlocked;
- adds the **AI keys** panel (id `ai-keys`; loaded on first show, as its own chunk, so it costs nothing in the page's
  start). It guides the person: create the vault with a passphrase, then add a key per provider, check it against the
  provider, pick a model for each, and choose a default.

How the vault protects data (from `march/vault`): the person's passphrase encrypts the keys (AES-256, PBKDF2 with 600 000
rounds); only the ciphertext is stored, in this browser. The vault is asked for the passphrase once per
browser session and locks after 15 minutes without use or when the browser closes. There is no recovery: a forgotten
passphrase means making a new vault. Requests with a key go from the browser straight to the provider (the page's CSP
must allow that provider in `connect-src`), and the cost is billed to the person's own account.

## Options

All of `VaultOptions`: `name` (database name, default `"march"`), `autoLock` (ms without use, default 15 minutes; `0`
never), `iterations` (PBKDF2 rounds for a new vault, default 600 000), `minLength` (shortest passphrase, default 10),
`shareTabs` (another open tab shares the unlocked vault, default `true`), `memory` (keep data in memory only, for tests),
and:

- `panel`: `{ id?, title?, place? }` for the keys panel (id `"ai-keys"`; `place` says where in the dock it goes), or
  `false` for the service only.

## Example

```tsx
import { AppUI, vaultPlugin, aiPlugin, codeEditorPlugin } from "march/ui";

function Ide() {
  let $open = "main.tsx";
  return <AppUI panels={[]} plugins={[
    // the vault first: aiPlugin waits for it
    vaultPlugin({ name: "my-ide", autoLock: 10 * 60 * 1000, panel: { title: "Keys" } }),
    aiPlugin({
      context: () => ({ file: $open, code: "export const x = 1;" }),
      apply: (file, code) => console.log("apply to", file, code),
      open: (id) => { $open = id; },
    }),
    codeEditorPlugin(),
  ]} kit={(kit) => {
    // Read the vault service and show whether it is unlocked.
    const v = kit.service<{ vault: { state: () => string } }>("vault");
    console.log("vault state:", v?.vault.state());
  }} />;
}
```

## Common mistakes

- Putting `aiPlugin` without `vaultPlugin`: the AI plugin never starts (a console warning says what it waits for).
- Using two vault names in one app without meaning to: each `name` is its own database, so keys saved under one are
  invisible under the other.
- Expecting the app to recover a lost passphrase: it cannot; the vault must be deleted and made again.
- Forgetting the CSP: the provider's host must be in `connect-src`, or checking a key fails.
