import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { TerminalDemo } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const until = async (fn, ms = 2000) => { const end = Date.now() + ms; while (!fn()) { if (Date.now() > end) throw new Error("timeout"); await new Promise((r) => setTimeout(r, 10)); } };
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const steps = [{ cmd: "npx march create app" }, { out: ["Creating…", "[ok] ready"] }, { cmd: "ls", out: "\x1b[32msrc\x1b[39m", prompt: "%" }];

test("TerminalDemo: motion off shows the whole session at once; readers get it as plain text", async () => {
  let done = 0;
  const m = mount(() => h(TerminalDemo, { steps, motion: false, autoplay: "mount", title: "zsh", onDone: () => done++ }));
  await tick(); await tick();
  const root = m.el.querySelector(".m-tdemo");
  assert.equal(root.getAttribute("role"), "group");
  assert.equal(root.getAttribute("aria-label"), "zsh");
  const screen = root.querySelector(".m-tdemo-screen");
  assert.equal(screen.getAttribute("aria-hidden"), "true");
  const cmds = Array.from(screen.querySelectorAll(".m-tdemo-cmd")).map((c) => c.textContent);
  assert.deepEqual(cmds.slice(0, 2), ["npx march create app", "ls"]);
  assert.ok(screen.querySelector(".m-term-tag"), "a [ok] tag becomes a badge");
  assert.ok(screen.querySelector(".m-term-fg-2"), "ANSI green");
  assert.equal(screen.querySelectorAll(".m-term-prompt")[1].textContent, "% ");
  assert.equal(root.querySelector("pre.m-sr-only").textContent, "$ npx march create app\nCreating…\n[ok] ready\n% ls\nsrc");
  assert.ok(root.classList.contains("is-done"));
  assert.equal(done, 1);
  m.dispose();
});

test("TerminalDemo: it types on the engine clock; pause and play; copy holds the commands", async () => {
  const m = mount(() => h(TerminalDemo, { steps: [{ cmd: "echo hi", out: "hi" }], speed: 1, lineDelay: 1, stepDelay: 1, autoplay: "mount", labels: { copy: "Kopyala" } }));
  await tick();
  const root = m.el.querySelector(".m-tdemo");
  assert.ok(root.classList.contains("is-playing"));
  const [toggle] = root.querySelectorAll(".m-tdemo-btn");
  assert.equal(toggle.getAttribute("aria-label"), "Pause");
  toggle.click();
  assert.ok(root.classList.contains("is-paused"));
  assert.equal(toggle.getAttribute("aria-label"), "Play");
  toggle.click();
  await until(() => root.classList.contains("is-done"));
  assert.equal(root.querySelector(".m-tdemo-cmd").textContent, "echo hi");
  assert.equal(root.querySelector(".m-tdemo-out").textContent, "hi");
  assert.equal(root.querySelector(".m-tdemo-copy").getAttribute("aria-label"), "Kopyala");
  m.dispose();
});

test("TerminalDemo: no bar when every part of it is off; autoplay off waits with a prompt", async () => {
  const m = mount(() => h(TerminalDemo, { steps, chrome: false, controls: false, copy: false, autoplay: false, height: 120 }));
  await tick();
  const root = m.el.querySelector(".m-tdemo");
  assert.equal(root.querySelector(".m-tdemo-bar"), null);
  assert.ok(root.classList.contains("is-idle"));
  assert.ok(root.querySelector(".m-tdemo-caret"), "a waiting prompt");
  assert.equal(root.querySelector(".m-tdemo-screen").style.getPropertyValue("block-size"), "120px");
  m.dispose();
});
