import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "BlockNotes",
  status: "experimental",
  since: "0.4.0",
  summary: "A block-based notes editor: text, three headings, bulleted and numbered lists, to-dos, quotes, callouts, toggles, code (SourceEditor), dividers, images and your own block types. \"/\" commands, Markdown shortcuts while typing, a formatting bar over selected text, a hover gutter to add and drag blocks, block selection with Shift and arrows, Markdown in and out, undo. With march/collab several people write one page and see who is in which block. Blocks rise in, collapse out, glide when reordered.",
  category: "office",
  composedOf: ["IconButton", "Button", "Chevron", "Checkbox", "OptionList", "TextInput", "Alert", "Popover", "Picture", "Kbd", "FormatToolbar", "SourceEditor"],
  behaviors: ["motion engine (play: enter, exit, FLIP move, unfold, morph, check)", "drag (draggable + ghost)", "dropzone (image files)", "list-nav (slash menu)", "safe content core (markdown in / out, sanitize)", "march/collab (blocks as records, presence)", "undo history (managers/undo)"],
  hubs: [],
});
