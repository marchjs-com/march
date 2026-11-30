`bindCommandKeys()` turns the `shortcut` of every registered command into a real keyboard shortcut. Registering a command
with `shortcut: "mod+s"` only describes the key (menus and tooltips show it); this function is what listens for it and
runs the command. Call it once, in your app shell, and every command, including ones registered later, responds to its
key.

## When to use

- Any app whose commands have shortcuts: call it once at startup or in the root component.
- It is not needed for commands without shortcuts, nor when you bind keys yourself with `key()` from `march/ui`.

## How it works

It watches the registry in a reactive root of its own. For each command that has a `shortcut` it binds that key combination
through `key()` (`ui/keys`), with these properties:

- the key fires `command.run()`; a failed command never throws into the key handler;
- it is active only while `command.enabled()` is true (so `when`, permission and busy state apply: a disabled Save does not
  react to Ctrl+S);
- the binding is described with the command's title and group (default group "Commands", translated), which is what a
  shortcut help sheet lists;
- when commands are added, removed or replaced, bindings are added or removed to match.

It is deliberately simple: no scopes and no focus-based contexts. If two commands share a combination, the newest wins
(`commands.conflicts()` lists such clashes). The function returns `unbind`, which stops watching and removes every binding;
inside a component it is also called automatically when the component is disposed.

## Returns

`() => void`: call it to remove all the bindings.

## Example

```tsx
import { command } from "march/managers/command";
import { bindCommandKeys, CommandButton } from "march/managers/command/ui";

command({ id: "doc.save", title: "Save", shortcut: "mod+s", group: "File", run: () => saveDocument() });
command({ id: "doc.new", title: "New", shortcut: "mod+n", group: "File", run: () => newDocument() });

function App() {
  bindCommandKeys(); // Ctrl+S / Cmd+S and Ctrl+N / Cmd+N now work everywhere

  return <CommandButton command="doc.save" />; // its tooltip shows the same shortcut
}
```

## Common mistakes

- Never calling it: the shortcuts are shown in menus and tooltips, but pressing the keys does nothing.
- Calling it in several components: the same combination is bound more than once. Call it once.
- Expecting different shortcuts per screen: there are no scopes; use `when` on the commands so they are disabled where they do
  not apply.
