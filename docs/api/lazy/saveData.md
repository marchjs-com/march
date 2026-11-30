`saveData()` tells you whether the visitor would rather not spend data on things they did not ask for. It returns `true`
when the browser reports the "Save-Data" preference (data saver mode on a phone, for example) or a 2G-class connection
(`effectiveType` of `slow-2g` or `2g`). March checks it before every speculative download, such as `prefetchCommon()`;
you should too.

## When to use

- Before prefetching, autoplaying video, loading high-resolution images or any other "nice to have" download:
  **saveData**.
- Choosing which things to load because the user asked for them: you do not need it; always load those.

## How it works

It reads `navigator.connection` (the Network Information API). Browsers without that API, such as Safari and Firefox,
give no information, so `saveData()` returns `false` there: treat it as "definitely save data", never as "definitely
fast". It reads the value each time you call it, so a user who switches on data saving mid-session is respected from
then on. It is a plain function, not a signal.

## Returns

`true` when data saving is requested or the connection is 2G-class, otherwise `false`.

## Example

```ts
import { saveData, whenIdle } from "march/lazy";

// prefetch the next article's images only when it costs the visitor nothing they objected to
function warmNext(urls: string[]) {
  if (saveData()) return;
  whenIdle(() => {
    for (const u of urls) new Image().src = u;
  });
}
```

## Common mistakes

- Reading `false` as "the connection is fast": it only means no signal of a problem.
- Using it in JSX and expecting updates: it is not reactive; check it at the moment you decide.
