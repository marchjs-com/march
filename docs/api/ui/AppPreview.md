`AppPreview` is the **preview panel of an IDE shell**: a stage that shows what the person is building, with a toolbar
above it to try that result in another theme, accent, light or dark mode, language, device size or network speed, and a
full-screen button. The settings apply **only to the preview**; the page around it keeps its own look.

## When to use

- In a playground or `AppUI` app, as the content of a "Preview" panel, around the component the person is editing.
- You want to test responsive behaviour (phone, tablet, desktop frame), a theme, a language or a slow network without
  changing the whole page.
- For a plain framed example without tools, a normal container is enough. For only the device frame, use
  **DevicePreview**.

## How it works

`AppPreview` runs once and returns a joined block: a **toolbar** (shown only while it has something to show), the
**stage** with your `children` in its middle, and an optional `footer` under it.

- **Tools are off by default.** Name the ones you want with `toolbar`: `true` for all, or
  `{ theme, accent, mode, language, fullscreen, device, network }` with `true` for each wanted. `tools` (your own nodes)
  appear at the start of the bar and also make the bar show.
- **Theme, accent and mode** are written on the stage (`data-m-theme`, `data-m-accent`, `data-theme`), so only the preview
  restyles. Pass a signal to `theme`, `accent` or `mode` to control or save the choice (defaults: `""` = the page's
  theme, `"primary"` = the theme's accent, `"system"` = the page's light / dark).
- **Language** is a signal holding a code from `languages` (`[{ value, label }]`); `""` is the default texts. The preview
  does not translate by itself: read `language()` in your content (or an i18n scope) to switch.
- **Device**: a signal with a device id (`""` fills the panel). The content is then drawn in a `DevicePreview` at the
  device's real size, fitted to the stage, with `rotate` turning it sideways. The tool's list comes from `devices`
  (default the whole `PREVIEW_DEVICES` catalog plus any you add).
- **Network** slows only calls of the code in the preview (fetch / XHR), by a chosen profile (for example offline or a slow connection). The page's
  `fetch` and `XHR` stay wrapped while the tool is on. Give `scope` (a `CallScope`) when the preview code shares the page,
  so that only its calls and device values (`navigator.onLine`...) are affected.
- **Full screen** uses the browser's Fullscreen API; where the browser refuses it (some embedded views), the preview
  covers the page instead. Esc or the button again leaves it. In full screen the toolbar floats at the top and slides
  away; moving the pointer to the top edge brings it back (touch screens keep it in place).

## Props

`theme`, `accent`, `mode`, `language`, `device`, `rotate` (signals; each made internally when omitted), `devices`,
`languages`, `scope`, `toolbar`, `tools`, `label` (the toolbar's accessible name, default "Preview tools"), `children`,
`footer` (under the stage, for example the shown component's code), and `class`. `devices`, `languages` and `toolbar`
accept signals.

## Example

```tsx
import { AppPreview, Button, PREVIEW_DEVICES } from "march/ui";
import { signal } from "march";

function ComponentPreview() {
  const device = signal("");        // "" fills the stage
  const language = signal("");
  let $count = 0;
  return <AppPreview
    device={device} language={language}
    toolbar={{ theme: true, mode: true, language: true, device: true, network: true, fullscreen: true }}
    languages={[{ value: "", label: "English" }, { value: "tr", label: "Türkçe" }]}
    devices={PREVIEW_DEVICES}
    footer={<code>{"<Button>Counter</Button>"}</code>}>
    <Button on:click={() => { $count++; }}>
      {language() === "tr" ? "Sayaç" : "Counter"}: {$count}
    </Button>
  </AppPreview>;
}
```

## Accessibility and keyboard

The toolbar has `role="toolbar"` with the accessible name from `label`. Every tool is a real button or menu with a name;
the device and network buttons describe their current value in the label (for example "Screen size: Fit"). Esc leaves
full screen, unless a menu, list or dialog is open (that one closes first).

## Common mistakes

- Expecting a toolbar by default: without `toolbar` (or `tools`) no bar is drawn.
- Expecting the language tool to translate your content: it only changes the `language` signal.
- Giving `toolbar={{ accent: false }}` and expecting all the others on: only tools set to `true` show.
- Using the network tool without `scope` when the preview code shares the page: every call on the page is slowed.
