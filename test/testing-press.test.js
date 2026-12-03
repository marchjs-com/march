// march/testing press(): the key after the modifiers reaches the handler; "+" is a key of its own ("+", "Shift++").
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, renderTest } from "../src/testing/index.ts";
installDom();
const { h } = await import("../src/index.ts");

test("press: a plain key, a combo and the + key itself", async () => {
  const seen = [];
  const s = renderTest(() => h("button", { onKeyDown: (e) => seen.push(`${e.ctrlKey ? "ctrl+" : ""}${e.shiftKey ? "shift+" : ""}${e.key}`) }, "k"));
  const b = s.get("button");
  await s.press("Enter", b);
  await s.press("Ctrl+s", b);
  await s.press("+", b);
  await s.press("Shift++", b);
  assert.deepEqual(seen, ["Enter", "ctrl+s", "+", "shift++"]);
  s.dispose();
});
