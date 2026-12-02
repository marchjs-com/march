// SourceEditor's foot line (CodeEditor's): the owner's message with its dot, the source chips, then the hint, the
// Format button, the shortcuts menu and the copy button. Loaded with the first editor that has a message, a hint or
// source chips (an editor without them never downloads Dropdown, Chip, Kbd and CopyButton).
import { h } from "../../../dom/h.ts";
import { untrack, type Signal } from "../../../core/reactive.ts";
import { t } from "../../../core/i18n.ts";
import { cx, val, type MaybeFn } from "../../../ui/util.ts";
import { StatusDot } from "../../feedback/status-dot/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { CopyButton } from "../../actions/copy-button/index.ts";
import { Dropdown } from "../../actions/menu/index.ts";
import { Kbd } from "../../typography/kbd/index.ts";
import { command as commandIcon } from "../../../icons/glyphs/command.ts";
import { sparkles as formatIcon } from "../../../icons/glyphs/sparkles.ts";
import type { SourceEditorProps } from "./index.ts";

/** What the foot line needs from its editor. */
export interface FootProps {
  props: SourceEditorProps;
  /** The text (for the copy button). */
  text: () => string;
  /** The chosen source chip. */
  chosen: Signal<string | undefined>;
  /** The editor's own key rows (empty until the engine is there). */
  keys: () => { keys: string; label: string }[];
  /** Runs an engine command (formatDocument). */
  run: (command: string) => void;
  readOnly: () => boolean;
}

/** The foot line's message (start) and its buttons (end). */
export function SourceEditorFoot(f: FootProps): unknown {
  const p = f.props;
  const status = (): "ok" | "error" | false => { const s = val(p.status); return s === undefined ? "ok" : s; };
  const keysLabel = (): string => val(p.shortcutsLabel) ?? t`Keyboard shortcuts`;
  const keyRow = (k: { keys: string; label: unknown }): unknown => h("li", { class: "m-source-editor-key" },
    h("span", { class: "m-source-editor-key-what" }, () => val(k.label as MaybeFn<string>)),
    h("span", { class: "m-source-editor-key-keys" }, k.keys.split(/\s+/).map((chord, i) => [i ? " " : null, chord.split(/\+(?=.)/).map((key, j) => [j ? "+" : null, h(Kbd, {}, key)])])));
  const keysMenu = (): unknown => {
    const groups = new Map<string, { keys: string; label: unknown }[]>();
    const own = f.keys();
    if (own.length) groups.set(t`Editor`, own);
    for (const k of val(p.moreShortcuts) ?? []) { const g = val(k.group) ?? ""; groups.set(g, [...(groups.get(g) ?? []), k]); }
    return h("div", { class: "m-source-editor-keys", role: "group", "aria-label": keysLabel },
      [...groups].map(([g, rows]) => h("section", null, g ? h("h4", { class: "m-source-editor-keys-head" }, g) : null, h("ul", { class: "m-source-editor-keys-list" }, rows.map(keyRow)))));
  };
  const message = h("span", { class: () => cx("m-source-editor-msg", status() === "error" && "is-error"), role: "status", "aria-live": "polite" },
    () => (status() === false ? null : h(StatusDot, { tone: untrack(status) === "error" ? "warn" : "success", size: "sm" })),
    p.onMessage
      ? h(Button, { variant: "ghost", size: "sm", class: "m-source-editor-msg-text", onClick: () => p.onMessage!() }, () => val(p.message))
      : h("span", { class: "m-source-editor-msg-text" }, () => val(p.message)),
    p.sources?.length ? h("span", { class: "m-source-editor-sources", role: "group", "aria-label": t`Suggestion source` },
      p.sources.map((s) => h(Chip, { size: "sm", selected: () => f.chosen() === s.value, children: s.label, onClick: () => { f.chosen.set(s.value); p.onSourceChange?.(s.value); } }))) : null);
  const format = !p.format || p.formatButton === false ? null
    : () => (f.readOnly() ? null : h(Button, { variant: "ghost", size: "sm", icon: formatIcon, title: "Shift+Alt+F", onClick: () => f.run("formatDocument") }, () => val(p.formatLabel) ?? t`Format`));
  const keys = p.shortcuts === false ? null
    : h(Dropdown, { icon: commandIcon, label: keysLabel, variant: "ghost", size: "sm", placement: "top-end", panelClass: "m-source-editor-keys-panel", children: () => keysMenu() });
  const copy = p.copy === false ? null : h(CopyButton, { text: f.text, iconOnly: true, ...(p.copyLabel != null ? { label: p.copyLabel } : {}) });
  return [message, h("span", { class: "m-source-editor-foot-actions" }, p.hint ?? null, format, keys, copy)];
}
