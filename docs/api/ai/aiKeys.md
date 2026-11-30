`aiKeys(vault)` keeps the user's AI API keys safe and organised. It stores them in a `march/vault` (encrypted storage
the user unlocks), lets the user save several keys per provider (a "work" key, a "personal" key), remembers which one
is active, and stores the AI choices that go with them: the default provider, the model per provider, whether the user
consented, and any providers they added. Your UI then asks it for the key to hand to `chat()`.

## When to use

- A settings screen where the user pastes keys: **aiKeys**.
- One hard-coded key in a server-side script: not this; keys here live in the user's own vault, in the browser.
- Plain list of providers or their keys' format: `PROVIDERS`, `keyLooksLike`, `maskKey`.

## How it works

`aiKeys(vault)` takes an unlocked vault and returns an object of async methods. Nothing is read until you call one.
Each key is stored as `ai:key:<provider>:<id>` with its label and the time it was added; the choices live in the
`ai:settings` entry. Keys saved by the first version (`ai:key:<provider>`, one per provider) are moved to the new form
the first time anything is read.

- `list(provider?)` — the keys (`{ id, provider, label, key, added }`), in the providers' order, oldest first.
- `add(provider, key, label?)` — saves a key (the provider id must exist, otherwise it throws `AiError("bad")`). The
  provider's first key becomes its active one, and the very first key also becomes the default provider.
- `rename(id, label)`, `remove(id)` — `remove` makes the provider's next key active, and moves the default provider to
  another configured one when its last key is gone.
- `activate(id)` — the key a provider uses from now on.
- `get(provider)` — the active key's text (or the provider's first key), or `undefined`. This is what you pass to
  `chat()`.
- `configured()` — the providers that have at least one key.
- `settings()` / `saveSettings(partial)` — `{ provider?, models, consent, active, custom? }`; `saveSettings` merges.
- `addProvider({ name, kind, base })` / `removeProvider(id)` — the user's own providers (`base` must be https, or http
  on localhost); `removeProvider` deletes its keys too. They are registered for `chat()` as soon as settings are read.

## Example

```ts
import { aiKeys, chat, keyLooksLike, maskKey } from "march/ai";
import type { Vault } from "march/vault";

async function saveAndAsk(vault: Vault, pasted: string) {
  const keys = aiKeys(vault);                         // the vault must be unlocked
  const other = keyLooksLike(pasted);                 // "anthropic" when it starts with sk-ant-
  if (other && other !== "anthropic") console.warn(`This looks like a ${other} key`);
  const saved = await keys.add("anthropic", pasted, "work");
  console.log("saved", maskKey(saved.key));           // sk-a••••…  never print the whole key

  const key = await keys.get("anthropic");            // the active key of that provider
  if (!key) return;
  const r = await chat({ provider: "anthropic", key, model: "claude-sonnet-5-5", messages: [{ role: "user", content: "Hi" }] });
  return r.text;
}
```

## Common mistakes

- Passing a locked vault: its reads and writes fail until the user unlocks it.
- Showing `AiKey.key` in the UI: use `maskKey(key)`.
- Calling `chat()` with a custom provider id before any `aiKeys` method ran in this session: the saved custom
  providers are registered when settings are read, so call `keys.settings()` (or `get`) first.
- Expecting `get` to throw when no key exists: it returns `undefined`.
