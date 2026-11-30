`definePlugin(plugin)` checks and freezes a **plugin for `AppUI`** (March's IDE shell) and returns it. A plugin is the way
you add file types, panels, commands and shared services to an AppUI without touching AppUI itself. The built-in
`codeEditorPlugin`, `typeScriptPlugin`, `debuggerPlugin`, `vaultPlugin` and `aiPlugin` are all made with it.

## When to use

- You want a custom feature in an AppUI: a Markdown viewer for `.md` files, a "Run" command with a shortcut, a Problems
  panel, a service another plugin can call.
- You want that feature to be removable as a unit: everything a plugin adds is removed when the plugin is removed or
  the AppUI goes away.
- For one-off UI that needs no commands or file types, just pass a panel in `panels`.

## How it works

A plugin object has an `id`, optional `title`, `version` and `requires`, and `activate(ctx)`. `definePlugin` validates
that `id` is letters, digits, dots or dashes (it must start with a letter or digit) and that `activate` is a function; it
throws an `Error` otherwise. It returns a frozen copy.

`AppUI` starts plugins in order, each after the plugins named in `requires`. A plugin whose requirements are not active
waits (a console warning is printed) and starts as soon as they are. Then `activate(ctx)` runs with a context `ctx`:

- `ctx.fileType({ id, match, mount, title?, priority? })`: what opens a path. `match` is a RegExp or a function; if two
  types match, the higher `priority` wins. `mount(file)` returns the node to draw, called once per panel.
- `ctx.panel(dockPanel)`: a panel added to the workspace.
- `ctx.command(spec)`: a command for the palette, shortcuts and menus.
- `ctx.provide(name, service)` and `ctx.service(name)`: share an object by name (one provider per name); other plugins
  look it up when they need it.
- `ctx.on(event, fn)` and `ctx.emit(event, data)`: events between plugins.
- `ctx.onDispose(fn)`: run `fn` on removal.

Each `ctx.` call that adds something returns a function that removes it, and all of them run automatically when the
plugin is removed. If `activate` returns a function, that is also run on removal. If `activate` throws, what it added so
far is removed and the plugin is not started (the error goes to the console). Removing a plugin first removes the
plugins that require it.

## Parameters

- `p` (`AppPlugin`): `{ id, title?, version?, requires?, activate(ctx) }`.

## Returns

The same plugin, frozen, ready to pass in `AppUI`'s `plugins` (or `kit.add(plugin)`).

## Example

```tsx
import { AppUI, codeEditorPlugin, definePlugin } from "march/ui";
import { Markdown } from "march/ui";

// A plugin that previews Markdown files and adds a command.
const markdownPlugin = definePlugin({
  id: "my.markdown",
  requires: ["march.code"], // wait for the code editor plugin first
  activate(ctx) {
    ctx.fileType({
      id: "md", match: /\.md$/i, priority: 10,
      mount: (file) => <Markdown source={file.text()} />,
    });
    ctx.command({ id: "md.hint", title: "Markdown: show hint", run: () => ctx.emit("md:hint") });
    ctx.provide("markdown", { count: (text: string) => text.split(/\s+/).length });
    return () => console.log("markdown plugin removed");
  },
});

<AppUI panels={panels} plugins={[codeEditorPlugin(), markdownPlugin]} />
```

## Common mistakes

- An `id` with spaces or a slash: `definePlugin` throws.
- Providing the same service name from two plugins: the later one replaces it (a console warning is printed).
- Doing slow async work directly in `activate` and not handling its errors: `activate` is not awaited, so a rejected
  promise is not caught by the kit. Handle it yourself.
- Registering your own listeners outside `ctx` (for example `window.addEventListener`) and not removing them: use
  `ctx.onDispose` or return a cleanup function.
