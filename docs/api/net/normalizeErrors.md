`normalizeErrors(options?)` is a middleware that gives failed requests a predictable shape. Backends report validation
problems in different ways (`{ errors: {...} }`, `{ fields: {...} }`). This middleware looks for those two properties in the
error response body and copies the result into `error.context.fields`, so a form can always read field messages from one
place, whatever the server called them. It also lets you rewrite any error in one function.

## When to use

- Forms that show server-side validation messages next to their inputs.
- One central place to rename codes, change messages or turn a `403` into your own error type: the `map` option.
- Not needed when your server already returns errors you handle directly from `context.body`.

## Parameters

`normalizeErrors({ map? })`:

- `map` — `(error: AppError, ctx: Ctx) => AppError | void`. Called after the fields were extracted. Return a new or modified
  `AppError` to replace it, or nothing to keep the same one.

## How it works

It wraps `next()` and acts only on a thrown error:

1. The error is normalized with `AppError.from`.
2. It reads `error.context.body` (the parsed response body that `Net` stores for failed responses). If `body.fields` or
   `body.errors` is an object (checked in that order) and `context.fields` is not set yet, it copies it to
   `context.fields`. If the error's type was plain `"http"` it becomes `"validation"`. Arrays count as objects.
3. `map` runs, and the result is thrown.

It does not touch successful responses or errors without a body (network failures, timeouts). A 422, and a 400 whose body
names fields, already have type `validation`; the middleware adds the `fields`. A bare 400 stays a plain `http` error.

## Example

```ts
import { net, normalizeErrors, AppError } from "march/net";

net.use(normalizeErrors({
  map: (e) => {
    // Turn our backend's code into a friendlier message
    if (e.code === "EMAIL_TAKEN") return new AppError("That email is already registered", { ...e, type: "conflict", context: e.context });
  },
}));

// In a form submit handler:
export async function submit(values: SignUp) {
  try {
    await net.post("/api/users", values);
  } catch (e) {
    const err = e as AppError;
    // { email: "Invalid address" } whether the server sent `errors` or `fields`
    setFieldErrors(err.context["fields"] as Record<string, string> | undefined);
  }
}
```

## Common mistakes

- Expecting `context.fields` on a network or timeout error: those have no response body.
- Returning a new `AppError` from `map` without copying `context` (it would lose `fields`, `body`, `url`); pass
  `context: e.context`.
- Installing it after another middleware that rethrows its own error: it only normalizes errors that pass through it.
