`jsxCompleter(options)` builds the `complete` function of a `CodeEditor` for one JSX tag. While someone types
`<Button ` it offers the prop names you list (`variant`, `icon`, `disabled`); once they type `variant="` it offers that
prop's allowed values. You describe the props as data and get a working autocomplete without writing a parser. It is
meant for playgrounds and "edit a component's props" panels.

## Parameters

`options`:

- `tag` — the tag name to complete, e.g. `"Button"`, or a function returning it (when the tag can change). Dots are
  allowed (`"Menu.Item"`). Without `tag`, any opening tag is completed with the same props.
- `props` — a list of `JsxProp`, or a function returning one (so the list can change with state). Each:
  - `name` — the prop name.
  - `hint` — a short note shown beside the row (the type, what it does).
  - `values` — allowed string values. Picking the row writes `name=""` with the caret inside the quotes and offers the
    values at once.
  - `value` — what follows the name when there are no quoted values: `"={plus}"`, `"={false}"`. Leave out for a bare prop
    (`disabled`).

## Returns

A function `(ctx) => CodeCompletion | null` for `<CodeEditor complete={…} />`. It returns `null` when the caret is not
inside an opening tag of that name, so you can combine it with other completers.

## How it works

It looks at the text before the caret for `<Tag …` with no closing `>`. Inside the quotes of `name="…"` it offers the
`values` of that prop that start with what is typed. Elsewhere in the tag, it offers prop names that start with the
current word, skipping names already written, up to 9 rows. The list opens after a space, while a name is being typed,
or on Ctrl+Space. It does not complete inside `{…}` expressions or inside a quoted value of an unknown prop.

## Example

```tsx
import { CodeEditor, jsxCompleter } from "march/ui";

function ButtonPlayground() {
  let $code = "<Button ";
  return <CodeEditor bind:value={$code} lang="tsx"
    complete={jsxCompleter({
      tag: "Button",
      props: [
        { name: "variant", hint: "look", values: ["primary", "secondary", "ghost", "danger"] },  // variant="…"
        { name: "size", hint: "height", values: ["sm", "md", "lg"] },
        { name: "icon", hint: "icon before the label", value: "={plus}" },                       // icon={plus}
        { name: "loading", hint: "boolean", value: "={false}" },
        { name: "disabled", hint: "boolean" },                                                   // bare prop
      ],
    })} />;
}
```

## Common mistakes

- Expecting it to know your component: it offers only what you list. Generate the list from your component's metadata
  to keep it in sync.
- Listing a value that contains a quote: the quotes of the written attribute break the matching.
- Passing a plain array when the list changes (a prop depends on another): pass a function instead, it is read on every
  request.
