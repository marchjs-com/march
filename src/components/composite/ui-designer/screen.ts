// The design-mode screen (designModePlugin's panel): the bar (file, Tasarımdan çık) over UiDesigner. Loaded when the
// panel is first shown.
import { signal, untrack, effect, type Accessor } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { Select } from "../../../forms/inputs.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { Button } from "../../actions/button/index.ts";
import { x as closeIcon } from "../../../icons/glyphs/x.ts";
import type { Designer } from "./designer.ts";
import { UiDesigner } from "./ui.ts";
import type { DesignModeOptions, DesignModeService } from "./plugin.ts";

export function DesignScreen(props: { ctx: { o: DesignModeOptions; current: Accessor<Designer | null>; svc: DesignModeService; id: string } }): Element {
  const p = props.ctx;
  const { o, current } = p;
  // an edit of the designed file: the host builds the page again (typing in the code editor does it on its own)
  let seen = "", timer: ReturnType<typeof setTimeout> | undefined;
  effect(() => {
    const d = current();
    if (!d) return;
    const text = d.file.text();
    untrack(() => {
      if (text === seen) return;
      const first = !seen; seen = text;
      if (first) return;
      clearTimeout(timer);
      timer = setTimeout(() => { const f = o.file(); if (f) o.onEdit?.(f); }, 200);
    });
  });
  effect(() => {
    const d = current(), x = d?.reveal();
    if (!d || !x) return;
    untrack(() => { d.reveal.set(null); o.reveal?.(d.file.path, x.line); });
  });
  const chosen = signal("");
  // Escape with nothing selected leaves design mode (with a selection it selects the parent first: the canvas's key)
  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    const d = untrack(current);
    if (d && untrack(d.selected).length) return;
    e.preventDefault(); p.svc.close();
  };
  return h("div", { class: "m-dzm", onKeyDown: onKey },
    h("div", { class: "m-dzm-bar" },
      h("strong", { class: "m-dzm-title" }, o.title ?? t`Design mode`),
      () => {
        const list = o.files?.() ?? [], f = o.file();
        if (!list.length) return f ? h("code", { class: "m-dzm-file" }, f.path.replace(/^\/+/, "")) : null;
        chosen.set(f?.path ?? "");
        return h(Select, { size: "sm", "aria-label": t`File to design`, value: chosen, options: list.map((x) => ({ value: x, label: x.replace(/^\/+/, "") })), onChange: (v: unknown) => o.pick?.(String(v)) });
      },
      h("span", { class: "m-dzm-fill" }),
      h(Button, { size: "sm", variant: "secondary", icon: closeIcon, title: t`Back to the code and the preview (Esc, Ctrl+Shift+D)`, onClick: () => p.svc.close() }, t`Leave design`)),
    h("div", { class: "m-dzm-body" }, () => {
      const d = current();
      if (!d) return h(Empty, { size: "sm", title: t`Open a .tsx file to design its page.` });
      return untrack(() => h(UiDesigner, { designer: d, content: o.page(), categories: o.categories, devices: o.devices }));
    }),
  );
}
