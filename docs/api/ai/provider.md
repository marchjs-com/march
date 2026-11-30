`provider(id)` looks up one AI provider by its id and returns its full description (`AiProvider`): the API address,
the origin your CSP must allow, the request format, where the user makes a key and the models to suggest. It is how
`chat()` and `listModels()` find the service you named, and you can use it to read the same facts for your own UI.

## When to use

- You have an id (`"anthropic"`, a custom one) and want its `name`, `keyUrl`, `origin`, `local`, `hint`: **provider(id)**.
- You want all of them: `allProviders()` (or `PROVIDERS` for the built-in table).
- You are not sure the id exists: wrap the call in `try/catch`, or look in `allProviders()` yourself.

## How it works

The built-in table is searched first, then the custom providers registered with `registerProvider` (or loaded by
`aiKeys`). It returns the entry itself, not a copy, so treat it as read-only. An unknown id throws an `AiError` with
code `"bad"` and the message `march/ai: no provider "<id>"`; it never returns `undefined`.

## Example

```ts
import { provider, AiError } from "march/ai";

function keyHelp(id: string): string {
  try {
    const p = provider(id);
    return p.local ? p.hint ?? "Runs on this computer" : `Create a key at ${p.keyUrl}`;
  } catch (e) {
    if (e instanceof AiError) return "Unknown provider";   // a stale id from saved settings
    throw e;
  }
}
console.log(keyHelp("anthropic"));   // "Create a key at https://console.anthropic.com/settings/keys"
```

## Common mistakes

- Checking the result for `undefined`: it throws instead.
- Changing fields of the returned object: it is the shared table entry, so every later `chat()` sees the change.
- Looking up a custom id before it is registered (before `registerProvider` or the first `aiKeys` call): it throws.
