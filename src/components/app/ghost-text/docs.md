# GhostText

The faint completion after the caret of a text field, as code editors and mail apps show it. Tab (or → at the end)
takes it, Ctrl+→ (Alt+→ on a Mac) takes the next word, Escape drops it; the value never changes until a suggestion is
taken. The suggestion comes from the app — `suggest({ text, caret, before, signal })`: a model, a word list, the last
entries — asked after a pause in typing; a newer keystroke aborts the question before it (the `signal`).

```tsx
// the behaviour on any input or textarea
ghostText(field, { suggest: ({ before, signal }) => complete(before, signal) });
<textarea use:ghostText={[ghostText, { suggest }]} />
// a `ghost` prop for TextInput and Textarea
extend([TextInput, Textarea], ghostTextExtension);
<Textarea ghost={({ before }) => lastEntries.find((e) => e.startsWith(before))?.slice(before.length)} />
// the layer alone: draw any text after the caret of a field you manage
<GhostText field={el} text={$suggestion} />
```

The suggestion is only drawn: a mirror of the field (same font, padding, wrapping and scroll) lies over it and shows the
text after the caret, so the caret, selection, IME, spelling and undo stay the browser's own.

## Props

GhostText (the layer):

| Prop | Type | Default | |
|---|---|---|---|
| `field` | input / textarea | — | the field the layer sits on |
| `text` | string / accessor | — | the suggestion drawn after the caret (`""` draws nothing) |
| `motion` | `blur` `fade` `false` / `(el) => …` | `blur` | how it appears |
| `class` | class | — | |

`ghostText(field, options)` returns a stop function; `options`:

| Option | Type | Default | |
|---|---|---|---|
| `suggest` | `({ text, caret, before, signal }) => string \| Promise<string>` | — | required |
| `debounce` | ms | `250` | pause in typing before asking |
| `minLength` | number | `1` | characters before the caret needed to ask |
| `acceptKeys` | `("Tab" \| "ArrowRight")[]` | both | keys that take the whole suggestion (→ only at the end; ← in RTL text) |
| `wordKey` | boolean | `true` | Ctrl+→ / Alt+→ takes the next word |
| `motion` | as above | `blur` | |
| `labels` | `{ hint, announce(suggestion) }` | translated | the screen reader hint and announcement |
| `onAccept` | `(text, "all" \| "word") => void` | — | after a suggestion (or a word) was taken |
| `onDismiss` | `(suggestion) => void` | — | when Escape drops one |
| `class` | string | — | on the layer |

`ghostTextExtension` gives TextInput and Textarea `ghost={suggest | options | false}`.

## Accessibility

The layer is `aria-hidden` (it is a picture of text); the field is described by a hint ("Tab to accept the suggestion,
Escape to dismiss it.") and a polite LiveStatus says "Suggestion: …" once per new suggestion. Tab only takes a
suggestion while one is shown, so keyboard users still leave the field with Tab otherwise; Escape only drops a shown
suggestion and otherwise does what it did. Right-to-left text takes with ← and the ghost sits on the correct side.

## Motion

On the motion engine (`play`): the suggestion fades in with a slight blur ("blur") or a plain fade ("fade"); taking it
needs no animation (the text is simply there). `motion={false}` / `"none"` or reduced motion show it at once; your own
`(el) => …` gets the ghost element.

## Composed of

LiveStatus
