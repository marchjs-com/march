`AppError` is the one error shape of March. Whatever goes wrong in the network layer, a WebSocket, a render boundary or
a window error is turned into an `AppError`, so error handling code reads the same fields every time instead of guessing
whether it got a `TypeError`, a `Response` or a string. It extends `Error`, so `instanceof Error`, `message` and `stack`
work as usual.

## When to use

- Reading a failure from `net` / `Api`: `catch (e) { if (e instanceof AppError && e.type === "auth") … }`.
- Throwing your own domain error that the rest of the app (error toasts, `march/errors`) understands:
  `throw new AppError("Out of stock", { type: "conflict", code: "NO_STOCK" })`.
- Normalizing something unknown caught in a `try`: `AppError.from(e)`.
- Ignoring cancelled requests: `isAbort(e)` rather than checking the type yourself.

## Fields

- `message` — human-readable text (from the server body's `message`, `error` or `title`, else `HTTP 500`).
- `type` — `"network" | "offline" | "timeout" | "abort" | "http" | "auth" | "forbidden" | "notFound" | "validation" |
  "conflict" | "rateLimit" | "server" | "runtime" | "unknown"`. Without an explicit type it is derived from `status`:
  401 auth, 403 forbidden, 404 notFound, 409 conflict, 422 validation (400 too when its body names fields, otherwise a plain http), 429 rateLimit, 408 timeout, 5xx server, any
  other status http; no status gives `unknown`.
- `status` — the HTTP status, or `0` when there was no response.
- `code` — a stable machine code: your `code`, else `HTTP_<status>`, else the upper-cased type (`NETWORK`).
- `severity` — `"info" | "warning" | "error" | "fatal"`: `info` for aborts, `warning` for validation and offline,
  otherwise `error`.
- `source` — `"net" | "ws" | "window" | "promise" | "boundary" | "manual"` (default `manual`): which part raised it.
- `retryable` — true for network, offline, timeout, rateLimit and server errors (except status 501). `Net` retries only
  when this is true and the request is idempotent.
- `cause` — the original thrown value. `context` — free details: `net` adds `url`, `method`, `category`, the response
  `body` and a `retryAfter` (seconds); `normalizeErrors()` adds `fields`.

`AppError.from(e, extra?)` returns `e` itself when it already is an `AppError` (merging `extra.context` without
overwriting and setting `source` if it was `manual`). Otherwise it builds one: `AbortError` becomes `abort`,
`TimeoutError` `timeout`, a `TypeError` coming from `net` becomes `network`, other `Error`s `runtime`.

## Example

```ts
import { net, AppError, isAbort } from "march/net";

export async function save(draft: Draft) {
  try {
    return await net.post<Draft>("/api/drafts", draft);
  } catch (e) {
    if (isAbort(e)) return;                       // cancelled: not an error
    const err = AppError.from(e);
    if (err.type === "validation") {
      const fields = err.context["fields"];       // present when normalizeErrors() is installed
      showFieldErrors(fields as Record<string, string>);
    } else if (err.type === "auth") {
      redirectToLogin();
    } else {
      toast(err.message);
    }
  }
}

// Your own error, understood by the same handlers
export const outOfStock = () => new AppError("Out of stock", { type: "conflict", code: "NO_STOCK", severity: "warning" });
```

## Common mistakes

- Comparing `e.message` to decide what happened: use `type`, `status` or `code`.
- Treating `type: "validation"` as only HTTP 422: a 400 whose body names fields maps to it too (a bare 400 is `http`), so check `context.fields` when you need fields.
- Forgetting that an `AppError` thrown for an abort has `name: "AbortError"`; `isAbort(e)` covers both name and type.
