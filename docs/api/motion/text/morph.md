`morph(el, options?)` cycles through a list of texts, melting each one into the next with a cross-fade and a blur.
It is a loop for a headline whose key word changes ("Fast", "Small", "Accessible") or a greeting in several
languages.

## When to use

- A hero line with a changing word, a multilingual welcome: **morph** (a soft melt).
- The word rolls in from below and out at the top: **wordCycle**. A typed and deleted word: **typeLoop**.
- A text that changes once (a status): use a Signal and `<If>`, or an entrance effect.

## How it works

The words come from `options.words`, or, when it is not given, from the element's own text split at `"|"` (and
trimmed): `<h1>Merhaba|Hello|مرحبا</h1>`. `morph` stacks all of them in one CSS grid cell (`inline-grid`, every word
in `grid-area: 1 / 1`), so the element is as wide as the longest word and nothing around it jumps. Each word is
shown for `hold` ms (default 1600) and then cross-fades into the next one during the last `duration` ms (the change
time, default 500): the leaving word's
opacity goes down and the next one's goes up, and while a word is neither fully visible nor hidden it gets
`filter: blur(...)` of up to 8px. After the last word it melts back into the first. The accessible copy is the words
joined with ", ", so a screen reader reads them once.

It runs forever (`iterations: Infinity`) and keeps its structure (`keep: true`) until `stop()`, which restores the
original text. Options: `words`, `hold`, `duration` (the change time) and the shared `TextOptions` (`iterations`, `delay`, `essential`);
`by`, `stagger` and `from` do not exist for it. Reduced
motion shows the first word and does not cycle. It returns a `TextAnimation`.

## Example

```ts
import { morph } from "march/motion/text";

const el = document.querySelector<HTMLElement>(".hero-word")!;

// Words supplied in code instead of the "|" syntax
const a = morph(el, { words: ["Merhaba", "Hello", "Hola", "Bonjour"], hold: 2000 });

// Later
a.stop();
```

## Common mistakes

- Writing the words with ", " instead of "|" in the element: they are read as one long text. Use `|` or `words`.
- Expecting the element's width to change per word: it is fixed to the widest word on purpose.
- Forgetting `stop()` before removing the element.
