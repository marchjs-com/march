`aiPlugin(options?)` adds an **AI assistant to an `AppUI`**: an "AI" panel with a chat about the file the person has
open, four commands (explain, fix, write tests, ask about the selection) and an `"ai"` service other plugins can call.
It uses the person's **own API key**, kept by `vaultPlugin`; requests go from the browser to the AI provider and are
billed to the person's account, not to you.

## When to use

- Your IDE or playground should help people understand, fix and test the code they are editing.
- You want "bring your own key" with no server of your own. If you need a server-side AI, call your own API instead.

It requires `vaultPlugin` (`requires: ["march.vault"]`): if the vault plugin is missing, this one waits and never starts.

## How it works

The plugin has the id `march.ai`. It provides the `"ai"` service (`AiService`), adds the panel (id `ai`; loaded on first
show as its own chunk) and registers the commands in the group "AI":

- **AI: explain the file**: sends "Explain what this code does, briefly, step by step."
- **AI: fix the file**: asks for the whole fixed file in one code block, then a short list of changes.
- **AI: write tests**: asks for a `march/testing` test file in one code block.
- **AI: ask about the selection**: only available while `context().selection` is not empty.

Each command opens the panel (through your `open` callback) and sends the text. The chat itself reads the editor state
through `context()` **at the moment a message is sent**: the open file, its code, the selection, the problems and the
last run error (`AiContext`). A code block in an answer gets an **Apply** button which calls your `apply(file, code)`.
The first send to each provider shows what will leave the browser (your message and the open file) and asks to confirm.
The vault must be unlocked; the panel guides the person otherwise.

The service (`ctx.service("ai")`) lets other plugins use the same key:

- `chat(request)`: send a request to the default provider and model (or give `provider` / `model`); resolves to the
  result, throws "Add a key" when no key is saved.
- `ask(text, label?)`: open the AI panel and send a message there.
- `current()`: what a request would use now, `{ id, name, model }`, or `"locked"` or `"none"`.
- `openKeys()`: open the AI keys panel.

## Options

- `context`: `() => AiContext`, the editor's state `{ file?, code?, selection?, problems?, error? }`.
- `apply(file, code)`: put a code block into a file (the Apply button).
- `open(id)`: show a panel by id in your dock: used for the AI panel by the commands and for the keys panel ("Add a key").
- `system`: the instructions the model gets first, a string or a function returning one (or a promise): loaded once, on the
  first send. Put the framework and house rules here.
- `reference(text, context)`: async; returns reference text (the docs of the names the message uses), sent with that
  message only.
- `panel`: `{ id?, title?, place? }` of the AI panel (id `"ai"`).
- `keysPanel`: id of the keys panel (default `"ai-keys"`).

## Example

```tsx
import { AppUI, vaultPlugin, aiPlugin, codeEditorPlugin } from "march/ui";

function Ide(props: { openPanel: (id: string) => void; writeFile: (path: string, text: string) => void }) {
  let $file = "main.tsx";
  let $code = "export const total = (a: number[]) => a.reduce((x, y) => x + y);";
  let $selection = "";
  return <AppUI panels={[]} plugins={[
    vaultPlugin(),
    aiPlugin({
      // Read when a message is sent, so it is always the editor's current state.
      context: () => ({ file: $file, code: $code, selection: $selection }),
      apply: (file, code) => props.writeFile(file, code),
      open: (id) => props.openPanel(id),
      system: "You help with March (signal-based TypeScript UI). Reply with short code blocks.",
      panel: { title: "Assistant" },
    }),
    codeEditorPlugin(),
  ]} />;
}
```

## Common mistakes

- Not giving `context`: the model sees only the message, not the file.
- Not giving `open`: the commands send the message but the panel is not brought to the front. Pass your dock's open
  function.
- Not giving `apply`: the Apply button has nothing to do.
- Expecting AI without a key or an unlocked vault: `chat` throws "Add a key", `current()` says `"none"` or `"locked"`.
- Sending secrets: the open file leaves the browser for the provider; tell people so (the panel already does).
