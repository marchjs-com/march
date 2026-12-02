`sourceEditorOf(el)` returns the running engine of the `SourceEditor` an element is in (or is): the object `onReady`
hands over, with the text, the selection, the caret and every command. It is how page code that does not own the editor
reads it: a toolbar outside the editor, an AI panel that sends the selected code, an outline that follows the caret, a
check script. It returns `undefined` for an element outside any SourceEditor and while the editor's engine is still
loading.

```tsx
import { sourceEditorOf } from "march/ui";

// the code selected in the editor that has the focus (an AI prompt's context)
const ed = sourceEditorOf(document.activeElement);
const sel = ed?.getSelection().ranges[0];
const selected = ed && sel && sel.anchor !== sel.head ? ed.doc.slice(Math.min(sel.anchor, sel.head), Math.max(sel.anchor, sel.head)) : "";
// the caret's line (1-based)
const line = ed ? ed.doc.lineAt(ed.mainRange.head) + 1 : null;
```

## When to use

- You own the editor: use `onReady` (it gives you the engine once) or the props (`goTo`, `marks`…).
- You do not own it (it is drawn by AppUI's code plugin, by another component, in a test): `sourceEditorOf`.

## How it works

Every SourceEditor records its engine for its frame (`.m-source-editor`) when the engine has loaded. The lookup walks
up from the element to the nearest frame, so any element inside the editor works: its text input, a line, a panel.
