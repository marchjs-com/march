// TerminalDemo (march/text): a terminal that types its own commands and prints their output, for a landing page, an
// install guide or a tutorial ("npm create …", then the lines it prints). It starts when it comes into view, can loop,
// pause and replay, and copies the commands. Output takes ANSI colours and [ok] / [warn] / [err] / [info] tags (the
// Terminal component's colours and parser). All timing runs on the motion engine (global speed and "pause all" reach
// it); reduced motion shows the whole session at once. Screen readers get the whole session as text, not the typing.
import "../../composite/terminal/terminal.css";
import "./terminal-demo.css";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { glyph } from "../../../ui/util.ts";
import { whenVisible } from "../../../ui/observe.ts";
import { still } from "../../../motion/engine/parts.ts";
import { animateValue } from "../../../motion/engine/value.ts";
import type { Playback } from "../../../motion/engine/playback.ts";
import { renderLine } from "../../composite/terminal/ansi.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { CopyButton } from "../../actions/copy-button/index.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { pause as pauseIcon } from "../../../icons/glyphs/pause.ts";
import { rotateCcw } from "../../../icons/glyphs/rotateCcw.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One step of the session: a typed command and / or printed output, and a pause after it. */
export interface TerminalStep {
  /** A command, typed character by character after the prompt. */
  cmd?: string | undefined;
  /** Output: one line, several lines, or a list (ANSI colours and [ok] / [warn] / [err] / [info] tags work). */
  out?: string | readonly string[] | undefined;
  /** Pause after this step, ms (default: `stepDelay`). */
  wait?: number | undefined;
  /** This command's own prompt. */
  prompt?: string | undefined;
}

/** Own texts. */
export interface TerminalDemoLabels {
  /** The region's name (default: the title, else "Terminal demo"). */
  region?: string | undefined;
  play?: string | undefined;
  pause?: string | undefined;
  replay?: string | undefined;
  /** The copy button (default "Copy commands"). */
  copy?: string | undefined;
}

export interface TerminalDemoProps {
  /** The session. @tr Oturum. */
  steps: MaybeFn<readonly TerminalStep[]>;
  /** The prompt before each command (default "$"). @tr Her komuttan önceki istem (varsayılan "$"). */
  prompt?: MaybeFn<string | undefined>;
  /** The window's title (e.g. "~/app — zsh"). @tr Pencerenin başlığı (ör. "~/app — zsh"). */
  title?: MaybeFn<string | undefined>;
  /** Typing speed: ms per character (default 42). @tr Yazma hızı: karakter başına ms (varsayılan 42). */
  speed?: MaybeFn<number | undefined>;
  /** Pause between output lines, ms (default 70). @tr Çıktı satırları arası bekleme, ms (varsayılan 70). */
  lineDelay?: MaybeFn<number | undefined>;
  /** Pause after each step, ms (default 450). @tr Her adımdan sonra bekleme, ms (varsayılan 450). */
  stepDelay?: MaybeFn<number | undefined>;
  /** "visible" (default: when it comes into view), "mount", or false (press play). @tr "visible" (varsayılan: görününce), "mount" ya da false (oynat'a basılınca). */
  autoplay?: "visible" | "mount" | false | undefined;
  /** Start again after the end: true, or the hold in ms (default 2400). @tr Bitince yeniden başla: true ya da bekleme ms (varsayılan 2400). */
  loop?: MaybeFn<boolean | number | undefined>;
  /** Play / pause and replay buttons (default true). @tr Oynat / duraklat ve yeniden oynat düğmeleri (varsayılan true). */
  controls?: boolean | undefined;
  /** A button that copies the commands (default true). @tr Komutları kopyalayan düğme (varsayılan true). */
  copy?: boolean | undefined;
  /** The window bar with its three dots (default true). @tr Üç noktalı pencere çubuğu (varsayılan true). */
  chrome?: boolean | undefined;
  /** Fixed height in px (default: grows with the session). @tr Px cinsinden sabit yükseklik (varsayılan: oturumla büyür). */
  height?: number | undefined;
  /** Called at the end of each run. @tr Her oynatmanın sonunda çağrılır. */
  onDone?: Handler<[]> | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: TerminalDemoLabels | undefined;
  /** false (or reduced motion): the whole session at once. @tr false (ya da azaltılmış hareket): tüm oturum hemen. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const linesOf = (o: TerminalStep["out"]): string[] => (o == null ? [] : typeof o === "string" ? o.split("\n") : [...o]);

/** `<TerminalDemo steps={[{ cmd: "npx march create app" }, { out: "[ok] ready in 1.2 s" }]} />` — a session that types itself. */
export function TerminalDemo(props: TerminalDemoProps): Element {
  const steps = (): readonly TerminalStep[] => val(props.steps) ?? [];
  const state = signal<"idle" | "playing" | "paused" | "done">("idle");
  const L = props.labels ?? {};
  let screen!: HTMLElement, cur: Playback | null = null, run = 0;
  const prompt = (s: TerminalStep): string => s.prompt ?? untrack(() => val(props.prompt)) ?? "$";

  const promptRow = (s: TerminalStep, text: string): { row: HTMLElement; cmd: HTMLElement } => {
    const cmd = h("span", { class: "m-tdemo-cmd" }, text) as HTMLElement;
    const row = h("div", { class: "m-term-row m-tdemo-row" }, h("span", { class: "m-term-prompt" }, `${prompt(s)} `), cmd) as HTMLElement;
    return { row, cmd };
  };
  const outRow = (line: string): HTMLElement => h("div", { class: "m-term-row m-tdemo-out" }, renderLine(line)) as HTMLElement;
  const caret = (): HTMLElement => h("span", { class: "m-tdemo-caret", "aria-hidden": "true" }) as HTMLElement;
  const scrollEnd = (): void => { if (props.height) screen.scrollTop = screen.scrollHeight; };

  // the whole session at once (reduced motion, or motion off)
  const showAll = (): void => {
    screen.replaceChildren();
    for (const s of untrack(steps)) {
      if (s.cmd != null) screen.append(promptRow(s, s.cmd).row);
      for (const l of linesOf(s.out)) screen.append(outRow(l));
    }
    const end = promptRow({}, "");
    end.cmd.after(caret());
    screen.append(end.row);
    state.set("done");
  };
  // time on the engine clock: a value from 0 to n over ms (pause and global speed apply)
  const tween = (ms: number, n = 1, step?: (v: number) => void): Promise<void> => {
    cur = animateValue(0, n, { duration: Math.max(0, ms), easing: "linear", ...(step ? { onUpdate: step } : {}) });
    return cur.finished;
  };
  const start = async (): Promise<void> => {
    if (!screen) return;
    const my = ++run;
    cur?.cancel(); cur = null;
    if (untrack(() => still(props.motion))) { showAll(); props.onDone?.(); return; }
    state.set("playing");
    screen.replaceChildren();
    const speed = untrack(() => val(props.speed)) ?? 42, gap = untrack(() => val(props.lineDelay)) ?? 70, after = untrack(() => val(props.stepDelay)) ?? 450;
    for (const s of untrack(steps)) {
      if (my !== run) return;
      if (s.cmd != null) {
        const { row, cmd } = promptRow(s, "");
        const c = caret();
        cmd.after(c);
        screen.append(row);
        scrollEnd();
        await tween(Math.min(320, speed * 4), 1);
        if (my !== run) return;
        const text = s.cmd;
        await tween(text.length * speed, text.length, (v) => { cmd.textContent = text.slice(0, Math.round(v)); });
        if (my !== run) return;
        cmd.textContent = text;
        await tween(Math.min(380, speed * 6), 1);
        c.remove();
      }
      for (const l of linesOf(s.out)) {
        if (my !== run) return;
        screen.append(outRow(l));
        scrollEnd();
        await tween(gap);
      }
      if (my !== run) return;
      await tween(s.wait ?? after);
    }
    if (my !== run) return;
    const end = promptRow({}, "");
    end.cmd.after(caret());
    screen.append(end.row);
    scrollEnd();
    state.set("done");
    props.onDone?.();
    const l = untrack(() => val(props.loop));
    if (l) { await tween(typeof l === "number" ? l : 2400); if (my === run) void start(); }
  };
  const toggle = (): void => {
    const s = untrack(state);
    if (s === "playing") { cur?.pause(); state.set("paused"); } else if (s === "paused") { cur?.play(); state.set("playing"); } else void start();
  };
  onCleanup(() => { run++; cur?.cancel(); });
  // a new session plays again once it has played
  let armed = false;
  effect(() => { steps(); untrack(() => { if (armed && state() !== "idle") void start(); armed = true; }); });

  const commands = (): string => steps().filter((s) => s.cmd != null).map((s) => s.cmd).join("\n");
  const transcript = (): string => steps().map((s) => [s.cmd != null ? `${s.prompt ?? val(props.prompt) ?? "$"} ${s.cmd}` : null, ...linesOf(s.out).map((l) => l.replace(/\x1b\[[0-9;]*m/g, ""))].filter((x) => x != null).join("\n")).join("\n");
  const name = (): string => L.region ?? val(props.title) ?? t`Terminal demo`;

  const bar = props.chrome === false && props.controls === false && props.copy === false ? null : h("div", { class: "m-tdemo-bar" },
    props.chrome === false ? null : h("span", { class: "m-tdemo-dots", "aria-hidden": "true" }, h("i"), h("i"), h("i")),
    h("span", { class: "m-tdemo-title" }, () => val(props.title) ?? ""),
    h("span", { class: "m-tdemo-tools" },
      props.controls === false ? null : [
        h(IconButton, {
          size: "xs", class: "m-tdemo-btn", icon: () => glyph(state() === "playing" ? pauseIcon : playIcon),
          label: () => (state() === "playing" ? L.pause ?? t`Pause` : L.play ?? t`Play`), onClick: toggle,
        }),
        h(IconButton, { size: "xs", class: "m-tdemo-btn", icon: glyph(rotateCcw), label: L.replay ?? t`Replay`, onClick: () => void start() }),
      ],
      props.copy === false ? null : h(CopyButton, { text: commands, iconOnly: true, label: L.copy ?? t`Copy commands`, class: "m-tdemo-copy" })));

  const root = h("div", {
    class: () => cx("m-term", "m-term-auto", "m-tdemo", `is-${state()}`, props.height && "is-fixed", val(props.class)),
    role: "group", "aria-label": name,
    ref: (x: HTMLElement) => {
      if (props.autoplay === "mount") queueMicrotask(() => void start());
      else if (props.autoplay !== false) {
        let seen = false;
        whenVisible(x, (v) => { if (v && !seen) { seen = true; void start(); } });
      }
    },
  },
  bar,
  h("div", { class: "m-term-scroll m-tdemo-screen", "aria-hidden": "true", ...(props.height ? { style: { "block-size": `${props.height}px` } } : {}), ref: (x: HTMLElement) => { screen = x; } }),
  h("pre", { class: "m-sr-only" }, transcript)) as HTMLElement;
  // before it plays: the first command waits behind the prompt (no empty box)
  queueMicrotask(() => { if (untrack(state) === "idle" && screen && !screen.firstChild) { const first = untrack(steps)[0] ?? {}; const r = promptRow(first, ""); r.cmd.after(caret()); screen.append(r.row); } });
  return root;
}
