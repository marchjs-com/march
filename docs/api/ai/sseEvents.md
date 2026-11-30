`sseEvents(response)` reads a streamed HTTP response in the server-sent-events format (the `data: {...}` lines that AI
providers use to send an answer piece by piece) and gives you one parsed JSON object per event, as an async iterator.
`chat()` is built on it. You need it only when you call a provider yourself, for something `chat()` does not cover
(tool calls, images), and want the same stream parsing.

## When to use

- Plain text chat with any built-in or custom provider: **chat()**, not this.
- A custom streaming `fetch` to an endpoint that sends `data:` events: **sseEvents(res)**.

## How it works

It decodes `res.body` as text and splits it at blank lines (both `\n\n` and `\r\n\r\n`). In each block the lines that
start with `data:` are joined and parsed with `JSON.parse`, and the object is yielded. The stream ends when the server
closes it or sends `data: [DONE]`. A block with no `data:` line (a comment or a keep-alive) is skipped, and so is a
`data:` line that is not valid JSON. The response must have a body, and a response whose status is not ok should be
checked by you first: this function does not look at `res.ok`. Event names (`event:`) are ignored; read the `type`
field of the data instead, as the providers put it there.

## Example

```ts
import { sseEvents } from "march/ai";

async function streamWords(url: string, key: string, body: unknown, onWord: (s: string) => void) {
  const res = await fetch(url, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);          // sseEvents does not check this
  for await (const event of sseEvents(res)) {
    const delta = (event as { choices?: { delta?: { content?: string } }[] }).choices?.[0]?.delta?.content;
    if (delta) onWord(delta);
  }
}
```

## Common mistakes

- Passing a non-streaming response (`stream: false`): there is a single JSON body, not events; use `res.json()`.
- Forgetting to stop reading: break out of the `for await` (or abort the fetch) to close the stream early.
