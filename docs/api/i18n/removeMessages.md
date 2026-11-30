`removeMessages(loc, keys)` deletes some translations from a language's messages and hands back what it removed. The text
for those keys then falls back as if they had never been translated: the base language (`"pt"` for `"pt-BR"`), then the
fallback locale (English by default), then the key itself. Everything shown on screen updates at once.

## When to use

- Previewing or testing a translation gap: remove a few keys, look at the fallback, then put them back.
- A translator editor or live-edit tool that lets someone delete a string and undo it.
- Unloading a feature's texts when a plugin or an optional module is removed.
- Not for switching language (use `setLocale`) and not for replacing a text (call `messages(loc, { key: "new" })`, which
  merges over the old one).

## How it works

The function looks up the locale's message table, and for each key in `keys` that exists it copies the pair into a result
object and deletes it from the table. It then calls `messages(loc, {})`, an empty merge whose only purpose is to bump
the version signal that every `t()` call reads, so bound text re-renders. Keys that were not present are ignored (they
do not appear in the result). If the locale has no messages at all, you get `{}` back.

## Parameters

- `loc` — the language code whose messages to edit (`"tr"`).
- `keys` — any iterable of keys (an array, a `Set`).

## Returns

An object `{ key: text }` with exactly what was removed. Pass it back to `messages(loc, removed)` to undo.

## Example

```ts
import { messages, removeMessages, setLocale, t } from "march/i18n";

messages("en", { "save": "Save", "cancel": "Cancel" });
messages("tr", { "save": "Kaydet", "cancel": "Vazgeç" });
await setLocale("tr");

const removed = removeMessages("tr", ["cancel"]);
t("cancel"); // "Cancel" (falls back to the English text)

messages("tr", removed); // undo
t("cancel"); // "Vazgeç"
```

## Common mistakes

- Dropping the return value and then being unable to restore the texts.
- Expecting the key itself to appear on screen: the fallback locale is tried first, so you only see the raw key when
  the fallback has no text either.
- Passing a single string instead of an iterable: a string is iterated character by character.
