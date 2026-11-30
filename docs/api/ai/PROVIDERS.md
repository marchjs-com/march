`PROVIDERS` is the built-in table of AI providers that `march/ai` can talk to. Each entry is an `AiProvider` that says
how to reach one service: its `id`, display `name`, the request format it speaks (`kind`), the API's `base` URL, the
`origin` your Content-Security-Policy must allow, where the user creates a key, and which models to suggest. It covers
Claude, ChatGPT, Gemini, DeepSeek, Kimi, Mistral, Groq, OpenRouter, Meta, Grok, Qwen, GLM, Together, Fireworks,
Cerebras, Perplexity and two programs on the user's own computer (Ollama, LM Studio).

## When to use

Read it to build a provider picker, to show a link to the page where a key is made, or to generate the CSP
`connect-src` list. To find one entry by id use `provider(id)`; to include providers the user added, use
`allProviders()`. Do not push into this array: add a custom provider with `registerProvider`.

## How it works

It is a plain array, in the order the providers are shown. Fields of an `AiProvider`:

- `id`, `name` — what you pass as `provider` to `chat()`, and what you show.
- `kind` — `"anthropic"`, `"openai"` (the format most providers copy) or `"gemini"`.
- `base`, `origin` — the API address and its origin. Add every origin you use to `connect-src`.
- `keyUrl`, `keyPrefix` — where the user makes a key, and how keys start (a hint for `keyLooksLike` / `maskKey`).
- `models` — suggestions shown before the real list is read; `listModels()` reads the provider's actual list.
- `chatModel` — a filter that keeps only chat models (drops embeddings, speech, image models) from that list.
- `local` — true for Ollama and LM Studio: no key needed, and the program must be told to allow your page's origin.
- `hint` — a note to show the user (how to set CORS for a local server).

## Example

```ts
import { PROVIDERS } from "march/ai";

// a provider picker with a "get a key" link, and the CSP origins the page must allow
const options = PROVIDERS.map((p) => ({ value: p.id, label: p.name, help: p.local ? p.hint : p.keyUrl }));
const connectSrc = PROVIDERS.filter((p) => !p.local).map((p) => p.origin).join(" ");
console.log(options.length, connectSrc);
```

## Common mistakes

- Treating a model name in `models` as complete: for most providers it is empty until `listModels()` runs.
- Forgetting the origin in `connect-src`: the browser blocks the request and `chat()` rejects with a `network` error.
- Pushing your own provider into the array: it is not saved or registered; use `registerProvider`.
