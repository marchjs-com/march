`keyLooksLike(key)` guesses which provider a pasted API key belongs to from how it starts, so you can warn the user
before saving: "this looks like an OpenRouter key, but you picked Claude". It returns a provider id, or `null` when it
cannot tell.

## When to use

- A key field in a settings form: compare the answer with the provider the user selected and show a hint on mismatch.
- Not a validity check: the only proof a key works is a call, for example `listModels(id, key)`, which throws `auth`
  for a refused key.

## How it works

The key is trimmed and compared with the `keyPrefix` of these providers, in this order: `anthropic` (`sk-ant-`),
`openrouter` (`sk-or-`), `groq` (`gsk_`), `gemini` (`AIza`), `xai` (`xai-`), `perplexity` (`pplx-`), `fireworks`
(`fw_`) and `cerebras` (`csk-`). The first match wins; that is why the more specific `sk-ant-` and `sk-or-` come first.
Plain `sk-` keys (OpenAI, DeepSeek, Moonshot, Qwen) and providers without a prefix are not recognised, so they give
`null`. It reads nothing from the network and never stores the key.

## Example

```ts
import { keyLooksLike } from "march/ai";

function checkPaste(selected: string, pasted: string): string | null {
  const guess = keyLooksLike(pasted);                  // "anthropic", "groq"… or null
  return guess && guess !== selected ? `This looks like a ${guess} key.` : null;
}
console.log(checkPaste("openai", "sk-ant-api03-abc"));  // "This looks like a anthropic key."
console.log(checkPaste("openai", "sk-proj-abc"));       // null: sk- alone is ambiguous
```

## Common mistakes

- Treating `null` as "invalid": it only means "unknown".
- Blocking the user when the guess differs: show a hint; a gateway or a proxy may use any key format.
