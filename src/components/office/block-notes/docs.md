# BlockNotes

A block-based notes editor. The document is a flat JSON list of blocks (nesting is `indent`): text, headings 1–3,
bulleted and numbered lists, to-dos, quotes, callouts, toggles, code (with a language, in SourceEditor), dividers,
images, and block types of your own. Every block has a hover gutter: "+" adds a block below, "⋮⋮" drags it and opens
its menu (turn into, duplicate, delete, move). Markdown goes in and out through the safe content core.

```tsx
import { BlockNotes } from "march/office";

<BlockNotes bind:blocks={$page} />
<BlockNotes markdown={"# Plan\n\n- [ ] Bütçe\n- [x] Tasarım"} placeholder="'/' ile blok ekleyin" />
<BlockNotes collab={room} />                         // createCollab({ base: { blocks: {} }, transport })
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `blocks` / `bind:blocks` | `Block[]` / signal | — | the document; `onChange(blocks)` after every change |
| `markdown` | string | — | starting content when `blocks` is empty |
| `readonly` / `disabled` | boolean | `false` | look only (toggles still open) / nothing reacts |
| `types` | `{ name: BlockTypeDef \| false }` | — | your own block types (`render`, `toMarkdown`, `create`, `icon`, `hint`, `keywords`, `shortcut`), or a built-in one changed / removed |
| `placeholder` | string | "Type '/' for commands" | the empty text block |
| `shortcuts` | boolean | `true` | Markdown while typing: `# `, `## `, `- `, `1. `, `[] `, `> `, `>> `, `! `, ` ``` `, `---` |
| `slash` | boolean | `true` | the "/" command list (ranked search) |
| `toolbar` | boolean / tools | `true` | the formatting bar over selected text: bold, italic, strike, code, link |
| `handles` | boolean | `true` | the hover gutter (+ and the drag handle) |
| `upload` | `(file) => url \| Promise<url>` | — | image files (drop or pick); without it images come by address |
| `history` | `UndoStack` | own (or the collab's) | where undo steps go |
| `collab` | `Collab<{ blocks }>` | — | write together (march/collab): blocks are records by id with an order key, each field merges on its own; others show beside the block they are in |
| `onSelect` | `(ids) => void` | — | block selection changed |
| `labels` | `BlockNotesLabels` | translated | every text, type and tone names, spoken announcements |
| `motion` | `true` / `false` / easing / `{ duration, easing, stagger }` / `(el, kind) => …` | `true` | kinds `enter`, `exit`, `move`, `unfold`, `morph`, `check` |
| `api` | `(api) => void` | — | `focus(id)`, `blocks()`, `markdown()`, `setMarkdown(md)`, `insert(block, after)`, `remove(ids)`, `select(ids)`, `undo()`, `redo()`, `history` |
| `class` | class | — | parts: `m-bn-block`, `m-bn-<type>`, `m-bn-gutter`, `m-bn-handle`, `m-bn-add`, `m-bn-text`, `m-bn-menu`, `m-bn-slash`, `m-bn-format`, `m-bn-peer` |

`blocksFromMarkdown(md)`, `blocksToMarkdown(blocks)` and `makeBlock(type, fields)` are exported for your own data.

## Keys

Enter splits a block (an empty list item leaves the list), Shift+Enter breaks the line, Backspace at the start merges
or turns the block back into text, Tab / Shift+Tab nest. Escape selects the block; arrows and Shift+arrows select
several, Delete removes them, Ctrl+D duplicates, Alt+Shift+↑ / ↓ move, Ctrl+/ opens the block menu, Ctrl+Enter ticks a
to-do or opens a toggle, Ctrl+Z / Ctrl+Shift+Z undo and redo.

## Accessibility

Every block's text is a `textbox` (multi-line) named by its block type ("Heading 1", "To-do"…), read-only and disabled
states are announced. The slash menu is a listbox the text box controls (`aria-expanded`, `aria-activedescendant`), so
arrows move through it without leaving the text. Callouts are notes, toggles say whether they are open, to-do ticks are
real checkboxes. Moves, merges and deletions are announced in a live region; other people's presence is shown, not
read out (it would interrupt typing).

## Motion

New blocks rise in, removed ones collapse out, reordered ones glide (FLIP), toggles unfold their children, a block that
changes type morphs, a ticked to-do pops. All on the motion engine: reduced motion and the global speed / pause apply,
`motion={false}` turns it off.
