`EditorFrame` is the box around an editor: a border, a focus ring that lights up while something inside has focus, an
optional head bar on top (a toolbar, tabs, a search field, a status) and an optional foot bar at the bottom (counts,
hints). Between them goes your editing area. RichTextEditor, MarkdownEditor and TreeEditor are all drawn inside it, so an
editor of your own looks and behaves like them without copying their CSS.

## When to use

- You build a custom editor (a code area, a canvas, a formula box) and want the standard editor frame with a toolbar
  and a status line.
- You want a ready editor: use **RichTextEditor** or **MarkdownEditor**; they already contain this frame.
- You only need a labelled card or panel: **Panel** or **Card**; the frame is specific to editing surfaces.
- You need only the bar: **PanelHeader**, which EditorFrame uses for both of its bars.

## How it works

`EditorFrame` runs once and returns a `div`; `children` become the middle of it, between the bars. The bars are
`PanelHeader`s, built lazily:

- The head bar appears when you give `head` or `actions` (or set `showHead` to something other than `false`). `head`
  fills the main area, `actions` the end side (view tabs, a status, undo and redo). It is muted and has a divider under it.
- The foot bar (a `<footer>`) appears when you give `foot` or set `showFoot`.
- `showHead` and `showFoot` accept a boolean or an accessor, so a bar can appear and disappear while the editor lives
  (`showHead={() => !$zen}`); `false` always hides it.
- `headProps` and `footProps` pass more props to the bars (`sticky`, `tone`, `divider`, `size`, `class`, `aria-live`...).
  Both bars use size `"sm"` unless you override it.
- `disabled` adds `is-disabled` (dimmed), `readonly` adds `is-readonly`; the frame only marks the state, your editor
  decides what it means. `ring={false}` removes the focus ring (`is-plain`), for editors that draw their own.
- Everything else (`id`, `style`, `data-*`, `ref`, listeners) lands on the frame `div`; `class` is added to the
  frame's own classes.


## Props

- `head`, `actions`, `showHead`, `headProps` - the head bar.
- `foot`, `showFoot`, `footProps` - the foot bar.
- `disabled`, `readonly`, `ring` - state classes and the focus ring.
- `children` - the editing area and anything after it (panels, pop-ups).
- `class`, `color`, and any other attribute for the frame element.

## Example

```tsx
import { EditorFrame, FormatToolbar } from "march/ui";

export function NoteEditor() {
  let $text = "";
  let $bold = false;

  return (
    <EditorFrame
      head={<FormatToolbar tools={["bold", "italic"]} pressed={{ bold: () => $bold }} onTool={(t) => t === "bold" && ($bold = !$bold)} />}
      actions={<span>Draft</span>}
      foot={() => <span>{$text.split(/\s+/).filter(Boolean).length} words</span>}
    >
      <textarea bind:value={$text} rows={8} style={{ width: "100%", border: 0 }} />
    </EditorFrame>
  );
}
```

## Accessibility and keyboard

The frame has no role and is not focusable; the focus ring appears around it while focus is anywhere inside. Give your
editing area a role and accessible name, and the head bar's contents their own (FormatToolbar is a labelled toolbar).
Use `footProps={{ "aria-live": "polite" }}` if the foot announces changing counts.

## Common mistakes

- Expecting the frame to handle editing: it draws a box only.
- Passing both a toolbar to `head` and a second toolbar in `children`: the bars belong in `head` and `foot`.
