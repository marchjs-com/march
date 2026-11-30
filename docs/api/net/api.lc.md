`api(Cls, options?)` returns the instance of an `Api` class that your app should use. Calling `api(UsersApi)` twice gives
the same object, so the class's endpoints, defaults and bound `Net` exist once. It is the only supported way to get an
`Api`: it is also where you choose which `Net` the class talks to.

## When to use

- Once per `Api` class, at module level: `export const users = api(UsersApi)`; import that constant everywhere.
- In tests or for a second backend: `api(UsersApi, { net: testNet })` gives a separate instance bound to that `Net`.
- Do not use `new UsersApi()` in app code.

## Parameters and returns

- `Cls` — a class that extends `Api` with a constructor that takes no arguments.
- `options.net` — a `Net` to use. Without it the instance is cached per class (a `WeakMap`) and uses the shared `net`.
  With it, a fresh instance is created every call, not cached, so keep the returned value in a constant.
- Returns the instance, typed as the class, so `users.byId({ id })` is fully typed.

Under the hood the first call creates the instance and the first endpoint call hooks the `Net`'s `net:revalidate` event,
so queries built from the endpoints refresh when the cache middleware revalidates in the background.

## Example

```ts
import { Api, api, createNet, HttpTransport } from "march/net";

class TodosApi extends Api {
  base = "/todos";
  list = this.get<{ id: number; title: string }[]>("/");
  add = this.post<{ id: number }, { title: string }>("/", { invalidates: ["todos"] });
}

// App code: the shared instance, bound to the global net
export const todos = api(TodosApi);

// Test code: the same class against a fake backend
const testNet = createNet({ baseUrl: "http://test" });
export const testTodos = api(TodosApi, { net: testNet });
```

## Common mistakes

- Calling `api(Cls, { net })` inside a component: every render creates a new instance. Create it once outside.
- Expecting `api(A, { net: x })` to return the same object as `api(A)`: it never does.
- Passing a class whose constructor needs arguments: `api()` calls `new Cls()` with none.
