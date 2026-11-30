`CORNERS` is the read-only list of the four page corners that page-wide controls can be placed in:
`["top-start", "top-end", "bottom-start", "bottom-end"]`, in that order. Each entry is a value of the `Corner` type
accepted by `addCornerControl`, `cornerControls` and the `corner` prop of `CornerControls`.

The names are logical, not physical. `start` and `end` follow the writing direction of the page: in a left-to-right
page `top-end` is the top right corner, in a right-to-left page (`dir="rtl"`, Arabic, Hebrew) it is the top left. The
CSS uses `inset-inline-start` / `inset-inline-end`, so you never swap corners yourself when the language changes.

## When to use

When you need to go over every corner: building a settings screen where people pick where a widget sits, validating a
value that came from storage or a URL, or doing something to each corner element (tests, devtools). `Layout` itself
walks `CORNERS` to place the content of its `corners` prop.

## Example

```tsx
import { CORNERS, addCornerControl, Badge, Button, type Corner } from "march/ui";

// a value read from settings: fall back to bottom-end when it is not a known corner
const saved = localStorage.getItem("chat-corner");
const chatCorner: Corner = CORNERS.includes(saved as Corner) ? (saved as Corner) : "bottom-end";

function ChatLauncher(props: { open: () => void }) {
  addCornerControl(chatCorner, <Button shape="pill" on:click={props.open}>Chat</Button>, 10);
  return null;
}

// a visual test: put a label in every corner (keep the removers to clean up)
const offs = CORNERS.map((c) => addCornerControl(c, <Badge>{c}</Badge>));
offs.forEach((off) => off());
```

## Common mistakes

- Writing `"bottom-right"` or `"top-left"`: those are not corners; the four names above are the only accepted values.
- Trying to change the array: it is typed `readonly` and shared by the whole library; copy it (`[...CORNERS]`) first.
