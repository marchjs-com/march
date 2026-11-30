`registerProvider(id, c)` makes a custom AI provider known to `march/ai`, so `chat()`, `listModels()`, `provider()` and
`allProviders()` find it by its id. Pass `null` as the second argument to forget it. The providers are kept in memory
only; nothing is saved.

## When to use

- You know the endpoint in code (a company gateway): call **registerProvider** once at startup.
- The user adds providers through your settings screen: use **aiKeys(vault).addProvider()**, which saves the provider
  in the vault and registers it, and registers the saved ones again in the next session when settings are read. You do
  not call `registerProvider` yourself then.

## How it works

With a description it runs `customProvider(c)` (which validates the address and throws an `AiError` with code `"bad"`
for an address that is not https, or http on localhost) and stores the result under `id`. Registering the same `id`
again replaces the old entry. With `null` it removes the entry. The key you pass as `id` is the one used in
`chat({ provider: id })`; it does not have to equal `c.id`, but keeping them equal avoids confusion. Built-in ids
(`"openai"`…) are looked up first, so a custom entry cannot override them.

## Example

```ts
import { registerProvider, allProviders, chat } from "march/ai";

registerProvider("acme", { id: "acme", name: "Acme gateway", kind: "openai", base: "https://llm.acme.example/v1" });
console.log(allProviders().map((p) => p.id));   // [...built-in ids, "acme"]

await chat({ provider: "acme", key: "token", model: "acme-large", messages: [{ role: "user", content: "Hello" }] });
registerProvider("acme", null);                 // forget it again
```

## Common mistakes

- Expecting it to survive a page reload: register again at startup, or use `aiKeys` which persists providers.
- Registering an id that equals a built-in one (`"openai"`): the built-in wins.
- Forgetting the origin in `connect-src` of your Content-Security-Policy.
