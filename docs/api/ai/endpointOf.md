`endpointOf(base)` checks an API address before a key is ever sent to it. It answers one question: "is this somewhere an
API key may safely go?" It returns the cleaned address with its origin, or `null` when the address is not allowed.
`customProvider`, `registerProvider` and `aiKeys.addProvider` use it; call it yourself to validate a form field before
saving.

## When to use

- A "custom endpoint" text field in your settings: validate with **endpointOf** and show an error on `null`.
- Computing the `connect-src` origin for an address the user typed: take `.origin` from the result.

## How it works

The text is trimmed and parsed as a URL. It is accepted only when:

- the protocol is `https:`, or `http:` with a host of `localhost`, `127.0.0.1` or `[::1]` (your own computer), and
- it has no username, password, query string or hash.

On success it returns `{ base, origin, local }`: `base` is the address with trailing slashes removed, `origin` is what
a CSP needs (`https://host[:port]`), and `local` is true for the localhost case. Anything else, including text that is
not a URL at all, returns `null`. It never throws.

## Example

```ts
import { endpointOf } from "march/ai";

endpointOf("https://llm.acme.example/v1/");  // { base: "https://llm.acme.example/v1", origin: "https://llm.acme.example", local: false }
endpointOf("http://localhost:11434/v1");     // { base: "http://localhost:11434/v1", origin: "http://localhost:11434", local: true }
endpointOf("http://llm.acme.example/v1");    // null: plain http on a real host
endpointOf("https://llm.acme.example/v1?key=abc"); // null: a key in the URL
```

## Common mistakes

- Treating a non-null result as "the server is reachable": it only validates the text.
- Passing a relative path (`"/v1"`): it is not a URL, so the result is `null`.
