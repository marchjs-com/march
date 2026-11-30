// march/editors/types: the formats (.env, captions, i18n, timeline, flow, LED, OpenAPI, editor.json rows) and every
// built-in type opening its own "new file" starter in the visual editor.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../testing/dom.ts";

const { document } = installDom({ url: "http://localhost/" });
const { render, signal, flush } = await import("../index.ts");
const { createAppKit } = await import("../components/composite/app-ui/kit.ts");
const E = await import("./index.ts");
const T = await import("./types.ts");
const env = await import("./views/env.ts");
const cap = await import("./views/captions.ts");
const i18n = await import("./views/i18n.ts");
const anim = await import("./views/anim.ts");
const flow = await import("./views/flow.ts");
const led = await import("./views/led.ts");
const api = await import("./views/openapi.ts");
const def = await import("./views/editor-def.ts");
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
/** Polls `test` (flushing effects between tries) until it returns something truthy; fails after `ms`. */
const until = async (test, ms = 5000, what = "the editor") => {
  const end = Date.now() + ms;
  for (;;) { flush?.(); const v = test(); if (v) return v; if (Date.now() > end) assert.fail(`${what} did not appear within ${ms} ms`); await new Promise((r) => setTimeout(r, 10)); }
};


test(".env: variables, export, quotes and comments read; written back with comments in place", () => {
  const lines = env.parseEnv('# top\nexport A=1\nB="two words" \nC=\'x\'\nD=plain # note\n\nE=\n');
  const vars = lines.filter((l) => "key" in l).map((l) => [l.key, l.value]);
  assert.deepEqual(vars, [["A", "1"], ["B", "two words"], ["C", "x"], ["D", "plain"], ["E", ""]]);
  const out = env.serializeEnv(lines);
  assert.equal(out, '# top\nexport A=1\nB="two words"\nC=x\nD=plain\n\nE=\n');
  assert.deepEqual(env.parseEnv(out).filter((l) => "key" in l).map((l) => l.value), ["1", "two words", "x", "plain", ""]);
});

test("captions: SRT, WebVTT and LRC read and written in their own format; times typed loosely", () => {
  assert.equal(cap.parseTime("00:01:02,500"), 62500);
  assert.equal(cap.parseTime("1:02.5"), 62500);
  assert.equal(cap.parseTime("62.5"), 62500);
  assert.ok(Number.isNaN(cap.parseTime("soon")));
  assert.equal(cap.formatTime(62500, "srt"), "00:01:02,500");
  assert.equal(cap.formatTime(62500, "lrc"), "01:02.50");
  const srt = "1\n00:00:01,000 --> 00:00:02,000\nHi\nthere\n\n2\n00:00:03,000 --> 00:00:04,500\nBye\n";
  const d = cap.parseCaptions(srt, "srt");
  assert.deepEqual(d.cues.map((c) => [c.start, c.end, c.text]), [[1000, 2000, "Hi\nthere"], [3000, 4500, "Bye"]]);
  assert.equal(cap.serializeCaptions(d), srt);
  const vtt = "WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nHi\n";
  assert.equal(cap.serializeCaptions(cap.parseCaptions(vtt, "vtt")), vtt);
  const lrc = cap.parseCaptions("[ar:Someone]\n[00:01.00]One\n[00:03.50]Two\n", "lrc");
  assert.deepEqual(lrc.cues.map((c) => [c.start, c.end, c.text]), [[1000, 3500, "One"], [3500, 7500, "Two"]]);
  assert.equal(cap.serializeCaptions(lrc), "[ar:Someone]\n[00:01.00]One\n[00:03.50]Two\n");
  assert.throws(() => cap.parseCaptions("1\nbad --> time\nx\n", "srt"));
});

test("i18n, timeline, flow, LED, OpenAPI helpers", () => {
  assert.deepEqual(i18n.keysOf({ en: { a: "", b: "" }, tr: { c: "", a: "" } }), ["a", "b", "c"]);
  assert.equal(i18n.checkI18n({ en: { a: "x" } }), null);
  assert.ok(i18n.checkI18n({ en: { a: 1 } }));
  assert.equal(anim.checkTimeline({ duration: 100, tracks: [{ id: "t", target: "a", prop: "x", keys: [{ at: 0, value: 1 }] }] }), null);
  assert.ok(anim.checkTimeline({ duration: 0, tracks: [] }));
  assert.ok(anim.checkTimeline({ duration: 10, tracks: [{ id: "t", target: "a", prop: "spin", keys: [] }] }));
  const types = flow.typesFor({ schema: "march.flow/v1", nodes: [{ id: "n1", type: "mystery", x: 0, y: 0 }, { id: "n2", type: "mystery", x: 0, y: 0 }], edges: [{ id: "e", from: "n1.out", to: "n2.in" }] });
  const m = types.find((x) => x.type === "mystery");
  assert.deepEqual([m.inputs.map((p) => p.id), m.outputs.map((p) => p.id)], [["in"], ["out"]]);
  assert.deepEqual(led.fit(["ab", "c"], 3, 3), ["ab.", "c..", "..."]);
  assert.deepEqual(led.paint(["...", "..."], 1, 1, "r"), ["...", ".r."]);
  assert.deepEqual(api.operationsOf({ paths: { "/a": { get: {}, post: {}, parameters: [] } } }).map((o) => `${o.method} ${o.path}`), ["get /a", "post /a"]);
});

test("editor.json rows: fields ⇄ schema keep kinds, titles, defaults, required and unknown parts", () => {
  const schema = { type: "object", required: ["name"], properties: {
    name: { type: "string", title: "Name", "x-tr": "Ad", default: "x" },
    n: { type: "integer", default: 3, minimum: 0 },
    mode: { type: "string", enum: ["a", "b"] },
    day: { type: "string", format: "date" },
    tags: { type: "array", items: { type: "string" } },
    nested: { type: "object", properties: { deep: { type: "string" } } },
  } };
  const rows = def.fieldRows(schema);
  assert.deepEqual(rows.map((r) => [r.key, r.kind]), [["name", "string"], ["n", "integer"], ["mode", "choice"], ["day", "date"], ["tags", "list"], ["nested", "string"]]);
  const back = def.schemaOfRows(rows);
  assert.deepEqual(back.required, ["name"]);
  assert.deepEqual(back.properties.n, { type: "integer", default: 3, minimum: 0 });
  assert.deepEqual(back.properties.mode, { type: "string", enum: ["a", "b"] });
  assert.deepEqual(back.properties.nested, schema.properties.nested, "a hand-written nested schema is kept");
});

test("builtinTypes: ids are unique; every type has a new-file starter that its own type opens", () => {
  const ids = T.builtinTypes.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const t of T.builtinTypes) {
    assert.ok(t.newFile?.length, `${t.id} has a starter`);
    for (const n of t.newFile) assert.ok(E.matcher(t.match)(`/x/${n.name}`), `${t.id} opens its starter ${n.name}`);
  }
});

for (const t of T.builtinTypes) {
  test(`builtin ${t.id}: its starter opens in the visual editor without errors`, async () => {
    const kit = createAppKit([]);
    kit.add(E.editorsPlugin(T.builtinTypes));
    const n = t.newFile[0];
    const s = signal(n.text());
    const file = { path: `/p/${n.name}`, text: () => s(), set: (v) => s.set(v) };
    const el = document.createElement("div"); document.body.appendChild(el);
    const errors = [];
    const orig = console.error; console.error = (...a) => { const m = a.map(String).join(" "); if (!/DeprecationWarning|--trace-deprecation/.test(m)) errors.push(m); };
    const dispose = render(() => kit.mount(file), el);
    try {
      await until(() => el.querySelector(`.m-ed[data-type="${t.id}"]`) && !el.querySelector(".m-ed-loading") && el.querySelector(".m-ed-doc, .m-edf, .m-ed-split, .m-ed-css"), 8000, `${t.id}'s editor`);
      assert.ok(el.querySelector(`.m-ed[data-type="${t.id}"]`), "the frame");
      assert.ok(!el.querySelector(".m-ed-loading"), "loaded");
      assert.ok(!el.querySelector(".m-ed-note"), `no error note: ${el.querySelector(".m-ed-note")?.textContent}`);
      assert.ok(el.querySelector(".m-ed-doc, .m-edf, .m-ed-split"), "the editor is drawn");
      assert.equal(s(), n.text(), "opening does not change the file");
      assert.deepEqual(errors, []);
    } finally { console.error = orig; dispose(); el.remove(); kit.dispose(); }
  });
}

test("march.project.json: Turkish checks; set keys edit and remove, missing keys are 'Ekle' rows, unknown keys flagged", async () => {
  const { checkProject, PROJECT_ORDER } = T;
  const msgs = (m) => checkProject(m).map((p) => `${p.level}:${p.key}`);
  assert.deepEqual(msgs({ name: "ok-app" }), []);
  assert.deepEqual(msgs({}), ["error:name"]);
  assert.deepEqual(msgs({ name: "Bad Name", entry: "main.css", dependencies: { dayjs: "^1.0.0" }, backend: { url: "api.x" }, color: 1 }),
    ["error:name", "error:entry", "error:dependencies", "error:backend", "warning:color"]);
  assert.match(checkProject({ name: "a", dependencies: { dayjs: "latest" } })[0].message, /tam olmalı/);
  const kit = createAppKit([]);
  kit.add(E.editorsPlugin(T.builtinTypes));
  const s = signal('{"name":"my-app","zzz":true}');
  const file = { path: "/march.project.json", text: () => s(), set: (v) => s.set(v) };
  const el = document.createElement("div"); document.body.appendChild(el);
  const dispose = render(() => kit.mount(file), el);
  try {
  await until(() => el.querySelector('.m-ed-pj-key[data-key="name"]'), 8000, "the manifest editor");
  assert.ok(el.querySelector('.m-ed-pj-key[data-key="name"]'), "name is edited in place");
  assert.ok(el.querySelector(".m-ed-pj-group.is-unknown"), "zzz is flagged");
  const add = [...el.querySelectorAll(".m-ed-pj-addrow")].find((r) => r.querySelector("code")?.textContent === "entry");
  assert.ok(add, "entry can be added");
  add.querySelector("button").click(); flush?.();
  const v = JSON.parse(s());
  assert.equal(v.entry, "src/main.tsx");
  assert.deepEqual(Object.keys(v), ["name", "entry", "zzz"], "added in the schema's order");
  assert.ok(el.querySelector('.m-ed-pj-key[data-key="entry"]'));
  const rm = [...el.querySelectorAll(".m-ed-pj-group.is-unknown button")].pop();
  rm.click(); flush?.();
  assert.deepEqual(Object.keys(JSON.parse(s())), ["name", "entry"]);
  assert.ok(PROJECT_ORDER.indexOf("name") < PROJECT_ORDER.indexOf("entry"));
  } finally { dispose(); el.remove(); kit.dispose(); }
});
