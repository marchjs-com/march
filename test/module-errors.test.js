// The runtime modules (db, schema, managers, theme / ui, motion, testing…) throw coded errors: e.code is the catalog's
// code and the message carries the fix and the docs link.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, renderTest } from "../src/testing/index.ts";
installDom({ url: "http://localhost/" });
const { h, render } = await import("../src/index.ts");
const { ERRORS } = await import("../errors/catalog.js");
const { openDb } = await import("../src/db/index.ts");
const { schema } = await import("../src/schema/index.ts");
const { commands } = await import("../src/managers/command/index.ts");
const { viewport } = await import("../src/managers/viewport/index.ts");
await import("../src/managers/focus/index.ts");
const T = await import("../src/theme/index.ts");
const { theme } = await import("../src/ui/theme.ts");
const E = await import("../src/motion/engine/index.ts");

/** The error has the code, the fix, the link, and the code is in the catalog. */
const coded = (code) => (e) => {
  assert.equal(e.code, code, e.message);
  assert.match(e.message, new RegExp(`^March ${code}: `));
  assert.match(e.message, /\. Fix: /);
  assert.ok(e.message.includes(`marchjs.com/e/${code}`), e.message);
  assert.ok(code in ERRORS, `${code} is in the catalog`);
  return true;
};

test("db: unknown store, missing key, no index, key exists", async () => {
  const db = openDb("module-errors", { version: 1, memory: true, stores: { notes: { key: "id" }, kv: {} } });
  assert.throws(() => db.store("todos"), coded("M3001"));
  await assert.rejects(db.store("notes").put({ text: "no id" }), coded("M3002"));
  await assert.rejects(db.store("kv").put({ a: 1 }), coded("M3003"));
  await assert.rejects(db.store("notes").find({ index: "byDate" }), coded("M3004"));
  await db.store("notes").add({ id: 1 });
  await assert.rejects(db.store("notes").add({ id: 1 }), coded("M3005"));
});

test("schema: unknown field type", () => {
  assert.throws(() => schema({ x: "nope" }), coded("M3010"));
});

test("managers: no such command, unknown breakpoint, not a viewport flag, unknown focus directive", async () => {
  await assert.rejects(commands.run("missing"), coded("M3031"));
  assert.throws(() => render(() => h("button", { "command:missing": true }), document.createElement("div")), coded("M3031"));
  assert.throws(() => viewport().up("huge"), coded("M3035"));
  assert.throws(() => render(() => h("p", { "when:phablet": true }), document.createElement("div")), coded("M3037"));
  assert.throws(() => render(() => h("div", { "focus:lock": true }), document.createElement("div")), coded("M3034"));
});

test("theme / ui: kebab-case id, incomplete colors, theme mode", () => {
  assert.throws(() => T.defineTheme({ ...T.hadi, id: "Bad Id" }), coded("M3050"));
  assert.throws(() => T.defineTheme({ ...T.hadi, id: "short", light: { ...T.hadi.light, cat: ["#000"] } }), coded("M3051"));
  assert.throws(() => theme.set("night"), coded("M3052"));
});

test("motion: unknown keyframes", () => {
  assert.throws(() => E.animate({}, "noSuchKeyframes"), coded("M3070"));
});

test("testing: nothing to click / focus, no field, no open dialog, wait timed out", async () => {
  const s = renderTest(() => h("p", {}, "hello"));
  await assert.rejects(s.click("Missing"), coded("M3092"));
  await assert.rejects(s.focus("Missing"), coded("M3093"));
  await assert.rejects(s.type("Missing", "x"), coded("M3094"));
  await assert.rejects(s.confirm(), coded("M3095"));
  await assert.rejects(s.wait(() => false, { timeout: 20 }), coded("M3091"));
  s.dispose();
});
