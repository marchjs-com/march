`notesNodes(text, options?)` turns the show notes of an episode into safe DOM nodes. Feeds put HTML, plain text or Markdown in the notes; this function accepts all three and never writes the text in as markup. With `onSeek`, every time such as `12:34` becomes a button that jumps there.

## When to use

- Showing episode notes, descriptions or comments from a feed in your own layout (`PodcastApp` does this for its episode page).
- Any user or third-party text with links where you want times to be seekable.
- Not for rich editing: it is for reading.

## Parameters

- `text`: the notes. If it contains HTML tags, it is parsed as HTML and passed through the sanitizer (only allowed tags and checked links remain); otherwise it is read as Markdown.
- `options.onSeek`: called with the seconds when a time button is pressed. Without it, times stay plain text.
- `options.label`: a function from the clock text (`"12:34"`) to the button's accessible label, for translation.

## Returns

An array of DOM `Node`s to append into an element. Times of the form `m:ss`, `mm:ss` and `h:mm:ss` become buttons, except inside links. Scripts, event handlers and unsafe links are never produced.

## Example

```tsx
import { notesNodes } from "march/player";

const notes = "Intro 0:00\n\n- Guest story 12:34\n- Q&A 1:02:03\n\nMore at [our site](https://example.com).";

const nodes = notesNodes(notes, { onSeek: (sec) => player.seek(sec), label: (clock) => `Jump to ${clock}` });
document.querySelector("#notes")!.append(...nodes);
```

## Common mistakes

- Setting the result with `innerHTML`: it returns nodes; append them (`el.append(...nodes)`).
- Passing a time without `onSeek` and expecting buttons: you must give the callback.
