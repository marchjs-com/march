`isAbort(e)` answers one question: "was this failure just a cancellation?" It returns `true` for an error that has
`name === "AbortError"` (what `fetch` and `AbortController` throw) or `type === "abort"` (what March's `AppError` uses for
a request that was cancelled, replaced by a newer `latest` request, or aborted by `net.cancel()` / `net.abortAll()`).
It accepts anything, including `null` and non-errors, and never throws.

## When to use

Cancelling is a normal part of a UI (the user typed another letter, left the page, pressed Cancel), so it should not
show an error toast or be counted as a failure. Put `isAbort` at the top of any `catch` around `net` calls. `Net` itself
uses it: aborts fire `net:abort` instead of `net:error`, are not retried, and are not sent to `march/errors`.

## Parameters and returns

- `e` — any value (`unknown`).
- Returns `boolean`.

## Example

```ts
import { net, isAbort } from "march/net";

let $results: string[] = [];
let $error = "";

export async function search(q: string) {
  try {
    // "latest": a newer search in the same category aborts this one
    $results = await net.get<string[]>("/api/search", { query: { q }, category: "search", policy: "latest" });
    $error = "";
  } catch (e) {
    if (isAbort(e)) return;          // replaced by a newer search: keep the current state
    $error = (e as Error).message;
  }
}
```

## Common mistakes

- Checking `e.name === "AbortError"` only: March's own aborts are `AppError`s of type `abort` (their `name` is also set to
  `AbortError`, but a custom error may only have the type); `isAbort` checks both.
- Swallowing every error because it "might be an abort": call `isAbort` and rethrow or handle all others.
