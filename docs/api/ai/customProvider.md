`customProvider(c)` turns a small description of your own AI endpoint, `{ id, name, kind, base }`, into a full
`AiProvider` that `chat()` and `listModels()` can use. It is for services that are not in `PROVIDERS`: a company
gateway, a self-hosted model server, a new vendor that copies the OpenAI format.

## When to use

- You only want the provider object (to inspect it or pass it around): **customProvider()**.
- You want `chat({ provider: id })` to find it by id: call **registerProvider(id, c)** (it calls this function).
- The user adds providers in a settings screen and you want them saved: **aiKeys(vault).addProvider()**.

## How it works

The `base` address is checked with `endpointOf`: it must be `https://…` (or `http://` on localhost, 127.0.0.1 or
`[::1]`), without a username, password, query or hash. A bad address throws an `AiError` with code `"bad"`. A good
one is cleaned (trailing slashes removed) and the result gets:

- `origin` derived from the address (what your CSP `connect-src` must allow) and `local` true for localhost,
- an empty `keyUrl` and no suggested `models` (use `listModels()`),
- a `chatModel` filter that drops embedding, speech, image and moderation models.

`kind` tells `chat()` which request format the server speaks: `"openai"` for the common chat-completions format,
`"anthropic"` or `"gemini"`.

## Example

```ts
import { customProvider, registerProvider, chat } from "march/ai";

const gateway = { id: "acme", name: "Acme gateway", kind: "openai" as const, base: "https://llm.acme.example/v1" };
console.log(customProvider(gateway).origin);   // "https://llm.acme.example"  (add it to connect-src)

registerProvider(gateway.id, gateway);         // now chat() knows the id
await chat({ provider: "acme", key: "…", model: "acme-large", messages: [{ role: "user", content: "Hi" }] });
```

## Common mistakes

- An `http://` address on a real host: refused, because a key would travel unencrypted.
- A base with `?key=…` in it: refused; keys go in headers, never in the URL.
- Expecting `customProvider` to register it: it only builds the object.
