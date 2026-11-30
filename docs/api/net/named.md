`named(name, middleware)` gives a middleware a readable name and returns the same function. The name is what the request
inspector, `ctx.steps` and logs show for that step, so a trace says `auth` or `rate-limit` instead of `middleware` or
an anonymous arrow.

## When to use

Wrap every middleware you write yourself. All of March's ready-made ones (`auth`, `cache`, `log`, …) are built this way.
It changes nothing about behavior.

## Parameters and returns

- `name` — the label shown for this step.
- `mw` — the middleware function `(ctx, next) => …`.
- Returns the same function (not a copy), with a `mwName` property set to `name`; its type is preserved.

`compose` reads `mwName` first, then the function's own `name`, then falls back to `"middleware"`.

## Example

```ts
import { net, named } from "march/net";

// A middleware that adds a header with the app version to every request
const appVersion = (v: string) => named("app-version", (ctx, next) => {
  ctx.req.headers["x-app-version"] ??= v;
  return next();
});

net.use(appVersion("2.4.1"));

// ctx.steps of any finished request now contains { name: "app-version", ms, ok }
net.on("net:done", ({ ctx }) => console.table(ctx.steps));
```

## Common mistakes

- Using `named()` expecting it to register the middleware: it only labels it; add it with `net.use()`.
- Giving two middleware the same name: both appear with that name in traces, which is confusing.
