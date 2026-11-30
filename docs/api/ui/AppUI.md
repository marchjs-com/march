`AppUI` is the **shell of an IDE-style app** (it is the core of March IDE). It gives you a top bar, a dockable workspace
where panels can be split, tabbed, moved and saved, and two slots (a side slot and a status slot). It does not draw any
editor or tool itself: those come from **plugins** (code editor, TypeScript, debugger, AI...) and from the panels you pass.

## When to use

- A tool where the user arranges several panels at once: files, an editor, a preview, a console. Panels can be dragged
  into rows, columns or tab groups, and the arrangement can be remembered.
- A playground or an admin tool that should look and behave like an editor.
- If you only need a fixed split layout, use **Splitter**. If you only need the dock workspace without the top bar and
  plugin system, use **DockLayout** (AppUI is built on it and accepts all its props).

## How it works

`AppUI` runs once. It creates a **plugin kit** (`createAppKit`) from `plugins`, then draws:

1. a **top bar** (`bar`): an optional `title`, an optional `description` written like a code comment (`// ...`), your
   `tools`, a flexible gap, and the **Layout** menu. The menu lists the presets, saved layouts ("Save this layout"),
   every panel (checked when open) and "Reset to default". It is `DockLayout`'s own menu;
2. the `side` slot next to the workspace (typically an ActivityBar);
3. the **DockLayout** workspace with all panels: yours (`panels`) plus the ones plugins added;
4. the `status` slot under it (typically a StatusBar).

Every prop of `DockLayout` also works here (`presets`, `preset`, `layout`, `persist`, `storage`, `api`, `onChange`,
`onClose`, `actions`, `narrow`...). With `persist="my-ide"` the layout and the saved layouts are kept in localStorage.

**Panels** are either a DockPanel (`{ id, title, content: () => node, place?... }`) or a **file panel**
(`{ id, title, file }` with `file = { path, text: () => string, set?(text) }`). A file panel is drawn by the *file type*
that matches its path, which a plugin registers (`codeEditorPlugin` opens `.ts`, `.tsx`, `.css`, `.json`... in a code
editor). With no matching type the file is shown as plain text, and when a plugin that matches arrives later the panel
is drawn again. `panels` may be a signal or computed list: a new item gets its tab, a removed one leaves.

**Plugins** are read once when `AppUI` is created. To add or remove one later, use the `kit` callback, which receives the
running kit (`kit.add(plugin)`, `kit.remove(id)`). When `AppUI` is removed from the page, the kit disposes every plugin
and everything they added.

## Props

- `panels` (required): the list of panels (see above). Accepts a signal.
- `plugins`: `AppPlugin[]` started in order, each after the ones it `requires`.
- `title`: text at the start of the top bar. Empty or `null`: none. Accepts a signal.
- `description`: a short quiet note beside the title, shown as a code comment. `descriptionMark` (default `"//"`) is what
  starts it; `""` for none.
- `tools`: your own nodes in the top bar, before the Layout menu.
- `side`: a node beside the workspace, at the start. `status`: a node under the workspace.
- `bar` (default `true`): `false` removes the top bar so only the workspace shows; open the menu yourself with the items
  from `api.layoutMenu()`.
- `layoutMenu` (default `true`): `false` hides the Layout button (same as `layoutLabel={false}`); accepts a signal.
- `layoutLabel` (default `"Layout"`): the button's name (its tooltip); `false` for no button. `layoutIcon`: your own icon.
- `kit`: called with the running plugin kit.
- `class`: extra classes on the root (`m-app`).
- Everything else goes to `DockLayout` (see its page).

## Example

```tsx
import { AppUI, codeEditorPlugin, definePlugin, Button, col, tabs } from "march/ui";

// A plugin that adds one command and one panel.
const hello = definePlugin({
  id: "my.hello",
  activate(ctx) {
    ctx.command({ id: "hello.say", title: "Say hello", run: () => console.log("hello") });
    ctx.panel({ id: "hello", title: "Hello", content: () => <p>Hi from a plugin</p> });
  },
});

function MiniIde() {
  let $text = "export const answer = 42;\n";
  const panels = [
    { id: "main", title: "main.ts", file: { path: "main.ts", text: () => $text, set: (t: string) => { $text = t; } } },
    { id: "log", title: "Console", content: () => <pre>ready</pre> },
  ];
  return <AppUI title="Mini IDE" description="edit and run" panels={panels}
    plugins={[codeEditorPlugin(), hello]}
    presets={{ default: { title: "Default", tree: () => col([.75, tabs("main")], [.25, tabs("log")]) } }}
    persist="mini-ide"
    tools={<Button size="sm" on:click={() => console.log($text)}>Run</Button>} />;
}
```

## Accessibility and keyboard

The workspace is the DockLayout's labelled region (`label` prop), tabs are real tabs, and the Layout menu is a Menu
(keyboard operable, opens with Enter or Space). The top bar's icon button needs a name: keep `layoutLabel` meaningful
when you translate. Shortcuts and commands that plugins add are listed in the command palette when you use it.

## Common mistakes

- Putting both `content` and `file` on a panel: a panel has one of them.
- Expecting `plugins` to be reactive: it is read once; use the `kit` callback to add or remove plugins later.
- Using `codeEditorPlugin()` and forgetting its `requires` partners: a plugin that needs another (`aiPlugin` needs
  `vaultPlugin`) waits silently, with a console warning, until the other is active.
- Hiding the bar (`bar={false}`) and then having no way to reset the layout: call `api.layoutMenu()` from your own menu.
- Forgetting `persist`: the arrangement resets on every reload.
