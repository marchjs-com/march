`AiError` is the one error class `march/ai` throws. Instead of a provider-specific message you can only read, it gives
you a `code` that says why the request failed in the user's terms, and the HTTP `status` when the provider answered.
That lets your UI choose what to do: ask for a new key, wait, top up, retry, or stay silent because the user pressed
Stop.

## When to use

You rarely construct it; you catch it around `chat()`, `listModels()` and the `aiKeys` helpers and branch on
`error.code`. Use `instanceof AiError` to tell these failures from your own bugs.

## How it works

`AiError` extends `Error` with `name = "AiError"`, a `code` and a `status`:

- `"auth"` — no key, or the provider refused it (HTTP 401 / 403). Ask the user for a (new) key.
- `"rate"` — too many requests (429). Wait and try again.
- `"quota"` — the account has no balance or credit left (402).
- `"network"` — no answer came: offline, the server is down, or the page's Content-Security-Policy blocks the
  provider's origin (`connect-src`). `status` is 0.
- `"bad"` — the request is wrong: an unknown provider id, an address that is not https, an unknown model, other 4xx.
- `"server"` — the provider failed (5xx) or sent an error inside the stream.
- `"abort"` — the request was stopped through its `AbortSignal` (a Stop button). Not a real failure; do not show it.

`retryAfter` (ms, at most two minutes) is set when the provider said how long to wait (its `retry-after` header);
`chat({ retry })` waits that long before trying again.

The `message` already names the provider and carries the provider's own text (cut to 300 characters). It never
contains the API key. The wording of the library's own messages ("Stopped", "could not connect", "no API key"...) is
written in English at the source through the `t` tag, so it follows the app's language: Turkish when Turkish is active. The
provider's own text is passed on as it came.

## Example

```ts
import { chat, AiError } from "march/ai";

async function send(key: string, text: string, onAuthFailed: () => void) {
  try {
    return await chat({ provider: "openai", key, model: "gpt-5", messages: [{ role: "user", content: text }] });
  } catch (e) {
    if (!(e instanceof AiError)) throw e;          // a bug of ours: let it surface
    if (e.code === "abort") return null;           // the user pressed Stop
    if (e.code === "auth") onAuthFailed();         // the key is missing or refused
    else if (e.code === "rate") console.warn("Slow down, retry in a moment");
    else console.error(e.message, e.status);
    return null;
  }
}
```

## Common mistakes

- Showing `abort` errors as failures: they are the user's own Stop.
- Matching on `message` text: wording changes; use `code`.
- Expecting `status` for `network` errors: it is 0 because no response arrived.
