`chat()` sends one conversation to an AI provider straight from the browser, streams the answer piece by piece and
resolves with the whole text and the tokens used. There is no server of your own in between: the request goes from the
user's page to the provider (Anthropic, OpenAI, Gemini, DeepSeek, Ollama on the user's own computer…) with the user's
own API key, so the user's account pays. One function covers every provider; it picks the right request format
(Anthropic Messages, OpenAI chat completions or Gemini) from the provider's entry in `PROVIDERS`.

## When to use

- A chat box, an "explain this" button or any feature that needs a model's answer: **chat()**.
- Keeping the user's keys safe and choosing between several of them: store them with **aiKeys(vault)** and pass
  `await keys.get(id)` as `key`.
- Showing the user which models their key can use: **listModels()**.
- A provider that is not built in: describe it with **customProvider / registerProvider**, then use its id here.

## How it works

`chat` runs once per call and returns a promise. It looks the provider up (`provider(id)`, an unknown id throws an
`AiError` with code `"bad"`), builds the request, sends it with `fetch` (no cookies, no referrer, never cached) and
reads the server-sent-event stream. The key goes in a header, never in the URL, and error messages never contain it.

- `onText(delta, text)` is called for every piece of the answer as it arrives: `delta` is the new piece, `text` the
  answer so far. Write `text` into a signal and the UI follows.
- When the stream ends, the promise resolves with `{ text, usage, model, stop }`. `usage.input` counts all tokens that
  were read (including the cached part), `usage.output` the tokens written, and `usage.cached` (only when the provider
  reports it) the part read from the provider's prompt cache, which is cheaper. `model` is the model the provider says
  it used; `stop` is the provider's own finish reason when one came.
- `cache` (default true) marks the `system` text for Anthropic's prompt cache; the other providers cache a repeated
  prefix by themselves. A long system text that never changes then costs about a tenth after the first send.
- Failures are `AiError`s: `auth` (key missing or refused), `rate`, `quota`, `network`, `bad`, `server`, `abort`.
  A missing key throws `auth` before any request, except for local providers (Ollama, LM Studio), which need none.
- A request is announced to the global load listener (`onLoad`) until the response headers arrive.

## Parameters

One object, `ChatRequest`:

- `provider` — the provider id: `"anthropic"`, `"openai"`, `"gemini"`, … (see `PROVIDERS`) or a registered custom id.
- `key` — the API key. Use `""` for local providers.
- `model` — the model id, for example `"claude-sonnet-5-5"`. `PROVIDERS[i].models` lists suggestions and
  `listModels()` reads the real list.
- `system` — optional instructions for the model, sent separately from the conversation.
- `messages` — the conversation: `{ role: "user" | "assistant", content: string }[]`, oldest first. Send the whole
  history each time; the providers keep no state.
- `maxTokens` — the longest answer, in tokens. Default 4096.
- `temperature` — randomness, passed on only when you give it.
- `cache` — see above. Default true.
- `signal` — an `AbortSignal`; aborting rejects with an `AiError` whose code is `"abort"`.
- `onText` — the streaming callback.

## Returns

`Promise<ChatResult>`: `{ text, usage: { input, output, cached? }, model, stop? }`.

## Example

```tsx
import { chat, AiError } from "march/ai";

function Ask(props: { apiKey: string }) {
  let $answer = "";
  let $busy = false;
  let $error = "";
  let stop: AbortController | null = null;

  const ask = async () => {
    stop = new AbortController();
    $busy = true; $answer = ""; $error = "";
    try {
      const r = await chat({
        provider: "anthropic",
        key: props.apiKey,
        model: "claude-sonnet-5-5",
        system: "Answer in one short paragraph.",
        messages: [{ role: "user", content: "What is a signal?" }],
        signal: stop.signal,
        // each piece as it arrives: the answer so far goes into the signal
        onText: (_delta, text) => { $answer = text; },
      });
      console.log(`${r.usage.input} tokens in, ${r.usage.output} out`);
    } catch (e) {
      if (e instanceof AiError && e.code !== "abort") $error = e.message;
    } finally { $busy = false; }
  };

  return <div>
    <button on:click={ask} disabled={$busy}>Ask</button>
    <button on:click={() => stop?.abort()} disabled={!$busy}>Stop</button>
    <p>{$answer}</p>
    <If when={$error}><p role="alert">{$error}</p></If>
  </div>;
}
```

## Common mistakes

- Sending only the newest message: the provider remembers nothing, so append the answer to `messages` and send the
  whole conversation next time.
- Forgetting the Content-Security-Policy: the page's `connect-src` must allow the provider's origin
  (`PROVIDERS[i].origin`), or the request fails with a `network` error naming the origin.
- A key placed in your own source code or `localStorage` in plain text: keep keys in a vault with `aiKeys`.
- Ollama and LM Studio must allow your page's origin (CORS); the provider's `hint` says how.
- Building the answer by concatenating `delta` yourself when `text` is already the whole answer so far.
