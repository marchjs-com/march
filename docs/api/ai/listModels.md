`listModels(id, key, signal?)` asks a provider which chat models the user's key can use and returns their ids. It does
two jobs at once: it fills a model dropdown with the real list instead of a guess, and, because a wrong key is
refused, it is the cheapest way to check that a pasted key works.

## When to use

- A model picker after the user chose a provider and entered a key: **listModels()**.
- A "test key" button: call it and catch an `AiError` with code `"auth"`.
- Before the key is known, or offline: show `provider(id).models`, the suggestions shipped with March.

## How it works

It reads the provider's model list endpoint (the key goes in a header) and returns an array of id strings:

- For Gemini only models that support `generateContent` are kept; for others the `id` of every entry is read.
- The provider's `chatModel` filter then drops embeddings, speech, image, moderation and similar models.
- Anthropic's list keeps the provider's own order (newest first); every other list is sorted by name, descending with
  numbers compared as numbers, so newer-looking names come first.
- A provider without a list endpoint answers 404: the suggested `provider(id).models` are returned instead (when it
  has any), because the key was not refused. Otherwise the error is thrown.
- Failures are `AiError`s (`auth`, `network`, …) like `chat()`'s. `signal` can cancel the request. Local providers
  (Ollama, LM Studio) accept an empty key.

## Example

```ts
import { listModels, AiError } from "march/ai";

async function loadModels(provider: string, key: string): Promise<string[]> {
  try {
    return await listModels(provider, key);          // e.g. ["claude-sonnet-5-5", …]
  } catch (e) {
    if (e instanceof AiError && e.code === "auth") return [];   // the key was refused
    throw e;
  }
}
```

## Common mistakes

- Reading an empty or short result as "no access": for OpenAI-style providers the list depends on the account.
- Calling it on every keystroke: it is a network request. Call it when a key is saved or the provider changes.
- Forgetting the provider's origin in `connect-src`.
