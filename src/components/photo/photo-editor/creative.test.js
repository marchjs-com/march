// The PhotoEditor's creative panels: Color, Swatches, Gradients, Patterns, Brushes, Character, Paragraph, Glyphs.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
installDom({ url: "http://localhost/" });
const { locale, t } = await import("../../../core/i18n.ts");
locale.set("en");
const { renderTest } = await import("../../../testing/index.ts");
const { Editor } = await import("./editor.ts");
const { coreCommands } = await import("./commands.ts");
const { installTools } = await import("./install.ts");
const D = await import("../../../image/doc/index.ts");
const common = await import("./panels/creative-common.ts");
const tr = (await import("./panels/tr-creative.ts")).default;

const { createRoot } = await import("../../../core/reactive.ts");
// installTools starts the airbrush clock under the caller's owner: a root per editor, disposed at the end
const roots = [];
after(() => { for (const d of roots) d(); });
const editor = () => createRoot((dispose) => {
  roots.push(dispose);
  const ed = new Editor();
  installTools(ed);
  ed.addCommand(...coreCommands());
  return ed;
});
const byLabel = (s, label) => s.all("[aria-label]").find((el) => el.getAttribute("aria-label") === label) ?? null;
const key = (el, k, extra = {}) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...extra }));
const textLayer = (ed, text = "Merhaba dünya") => {
  const e = ed.newDoc({ width: 200, height: 80 });
  const l = D.createPointText(e.doc, 10, 40, text, { size: 24 });
  e.doc.activeId = l.id;
  e.doc.selected = [l.id];
  e.srev.set(e.srev.peek() + 1);
  return { e, l };
};

test("Creative panels: every template text has Turkish", () => {
  // the panels' own tag, under another name (tools/i18n-keys.js reads t-tagged templates in .js files as library keys)
  const tag = t;
  for (const [k, v] of Object.entries(tr)) assert.ok(v && v !== "", `tr for ${k}`);
  locale.set("tr");
  try {
    assert.equal(tag`Gradients`, "Degradeler");
    assert.equal(tag`Brush ${"A"}, ${30} pixels`, "A fırçası, 30 piksel");
    assert.equal(t("Turkish letters"), "Türkçe harfler");
  } finally { locale.set("en"); }
});

test("Color panel: chips, swap / defaults keys, hex field, color models, recent colors", async () => {
  const { default: ColorPanel, MODES, gamutDistance, inGamut } = await import("./panels/color.ts");
  const ed = editor();
  const s = renderTest(() => ColorPanel(ed));
  assert.ok(byLabel(s, "Color"), "region named");
  ed.setColor("fg", [1, 0, 0, 1]);
  await s.click(byLabel(s, "Swap colors (X)"));
  assert.deepEqual(ed.bg(), [1, 0, 0, 1]);
  key(byLabel(s, "Colors"), "d");
  assert.deepEqual(ed.fg(), [0, 0, 0, 1], "D: default colors");
  assert.equal(ed.said(), "Default colors");
  // the hex field commits on Enter
  const hex = byLabel(s, "Hex color");
  await s.type(hex, "33cc66");
  key(hex, "Enter");
  await s.flush();
  assert.equal(common.hexOf(ed.fg()), "#33cc66");
  assert.ok(ed.recent().length >= 1, "committed colors are recent");
  // editing the background chip
  await s.click(byLabel(s, `Background color ${common.hexOf(ed.bg())}`));
  await s.type(byLabel(s, "Hex color"), "0000ff");
  key(byLabel(s, "Hex color"), "Enter");
  await s.flush();
  assert.equal(common.hexOf(ed.bg()), "#0000ff");
  // the models convert both ways
  for (const m of Object.keys(MODES)) {
    const def = MODES[m], v = def.from([0.2, 0.4, 0.6, 1], 0), back = def.to(v);
    if (m !== "web" && m !== "gray") assert.ok(Math.abs(back[0] - 0.2) < 0.02 && Math.abs(back[2] - 0.6) < 0.02, `${m} round trip`);
  }
  assert.ok(gamutDistance([0, 1, 0, 1]) >= 0);
  assert.equal(inGamut([0.5, 0.5, 0.5, 1])[3], 1);
  s.dispose();
});

test("Swatches panel: pick, Alt+click background, add the foreground, delete with the key, rename, groups", async () => {
  const { default: SwatchesPanel, swatchState } = await import("./panels/swatches.ts");
  const ed = editor();
  const s = renderTest(() => SwatchesPanel(ed));
  await s.flush();
  const tiles = s.all(".m-pe-sw-tile");
  assert.ok(tiles.length > 10, "Basic swatches shown");
  const second = ed.swatches()[1];
  await s.click(tiles[1]);
  assert.deepEqual(ed.fg(), second);
  tiles[2].dispatchEvent(new MouseEvent("click", { altKey: true, bubbles: true }));
  assert.deepEqual(ed.bg(), ed.swatches()[2], "Alt+click sets the background");
  const n = ed.swatches().length;
  ed.setColor("fg", [0.1, 0.2, 0.3, 1]);
  await s.click(byLabel(s, "Add the foreground color"));
  assert.equal(ed.swatches().length, n + 1);
  key(s.all(".m-pe-sw-tile")[0], "Delete");
  await s.flush();
  assert.equal(ed.swatches().length, n);
  assert.match(ed.said(), /deleted/);
  const st = swatchState(ed);
  st.rename("basic", 0, "Ink");
  assert.equal(st.items(st.groups()[0])[0].name, "Ink");
  await s.click(byLabel(s, "New group"));
  assert.equal(st.groups().filter((g) => !g.builtin).length, 1);
  assert.ok(byLabel(s, "Group name"), "rename field for the new group");
  s.dispose();
});

test("Gradients panel: pick sets the Gradient tool's gradient, new from the colors, edit, rename, delete, type", async () => {
  const G = await import("./panels/gradients.ts");
  const ed = editor();
  const s = renderTest(() => G.default(ed));
  await s.flush();
  assert.ok(byLabel(s, "Gradients"));
  await s.click(byLabel(s, "Spectrum"));
  const g = ed.options("gradient").gradient;
  assert.equal(g.stops.length, 7, "the tool draws the picked gradient");
  assert.equal(ed.shared.gradient, g);
  // Foreground to Background follows the colors: the tool option is cleared
  await s.click(byLabel(s, "Foreground to Background"));
  assert.equal(ed.options("gradient").gradient, null);
  // the tool's type
  await s.click(s.all("[role=radio],button").find((b) => b.getAttribute("title") === "Radial" || b.getAttribute("aria-label") === "Radial"));
  assert.equal(ed.options("gradient").type, "radial");
  // new from the colors, edited
  ed.setColor("fg", [1, 0, 0, 1]); ed.setColor("bg", [0, 0, 1, 1]);
  await s.click(byLabel(s, "New gradient from the colors"));
  const st = G.gradientState(ed), id = st.picked(), made = st.find(id);
  assert.ok(made && !made.g.builtin, "made in an own group");
  assert.deepEqual(made.p.gradient.stops.map((x) => x.color), [[1, 0, 0, 1], [0, 0, 1, 1]]);
  assert.ok(s.get(".m-pe-gr-edit"), "the GradientEditor opens on it");
  st.set(id, G.gradientFromCss("linear-gradient(90deg, #ff0000 0%, rgba(0, 255, 0, 0.5) 50%, #0000ff 100%)", made.p.gradient));
  assert.equal(ed.options("gradient").gradient.stops.length, 3, "edits reach the tool");
  assert.equal(ed.options("gradient").gradient.alpha[1].value, 0.5, "alpha becomes opacity stops");
  // CSS round trip
  const css = G.gradientToCss(st.find(id).p.gradient);
  assert.match(css, /^linear-gradient\(90deg/);
  // rename with F2
  const tile = s.get(`[data-id="${id}"]`);
  key(tile, "F2");
  await s.flush();
  const field = byLabel(s, "Gradient name");
  await s.type(field, "Sunrise");
  key(field, "Enter");
  await s.flush();
  assert.equal(st.find(id).p.name, "Sunrise");
  // delete with the key: the pick falls back to Foreground to Background
  key(s.get(`[data-id="${id}"]`), "Delete");
  await s.flush();
  assert.equal(st.find(id), null);
  assert.equal(st.picked(), "fg-bg");
  s.dispose();
});

test("Patterns panel: pick sets the pattern tools, define from the selection, rename, delete", async () => {
  const P = await import("./panels/patterns.ts");
  const ed = editor();
  const e = ed.newDoc({ width: 32, height: 32, background: "white" });
  e.doc.change("Fill", () => { const l = e.doc.add(e.doc.newPixelLayer("Red")); l.raster.fill({ x: 0, y: 0, w: 8, h: 8 }, [1, 0, 0, 1]); });
  const s = renderTest(() => P.default(ed));
  await s.flush();
  await s.click(s.get('[data-id="dots"]'));
  assert.equal(ed.options("pattern-stamp").pattern, "dots");
  assert.equal(ed.options("paint-bucket").pattern, "dots");
  common.flushFrames();
  ed.api.doc.select.rect(0, 0, 8, 8);
  const before = ed.shared.patterns.length;
  await s.click(byLabel(s, "Define pattern from the selection"));
  assert.equal(ed.shared.patterns.length, before + 1, "the tools see the new pattern");
  const p = ed.shared.patterns.at(-1);
  assert.deepEqual([p.width, p.height], [8, 8]);
  assert.ok(Math.abs(p.pixels[0] - 1) < 1e-3 && p.pixels[3] > 0.99, "the selected pixels, straight");
  assert.equal(ed.options("pattern-stamp").pattern, p.id);
  assert.match(ed.said(), /8 × 8/);
  const st = P.patternState(ed);
  st.rename(p.id, "Red tile");
  assert.equal(ed.shared.patterns.at(-1).name, "Red tile");
  key(s.get(`[data-id="${p.id}"]`), "Delete");
  await s.flush();
  assert.equal(ed.shared.patterns.length, before);
  assert.equal(st.remove("checker"), null, "built-ins stay");
  s.dispose();
});

test("Brushes panel: engine-drawn previews, pick, settings change the tool's brush, new preset, .abr import", async () => {
  const B = await import("./panels/brushes.ts");
  const ed = editor();
  ed.newDoc({ width: 64, height: 64 });
  const px = B.strokePreview(D.findBrush("hard-round"), 80, 24);
  let ink = 0;
  for (let i = 3; i < px.length; i += 4) ink += px[i];
  assert.ok(ink > 50, "the engine painted the preview stroke");
  ed.setTool("brush");
  const s = renderTest(() => B.default(ed));
  await s.flush();
  common.flushFrames();
  await s.click(s.get('[data-id="hard-round"]'));
  assert.equal(ed.options("brush").brush, "hard-round");
  assert.equal(ed.options("brush").size, 30);
  assert.equal(ed.options("brush").hardness, 100);
  const st = B.brushState(ed);
  st.edit((p) => { p.spacing = 0.5; p.angle = 30; p.shape = { ...p.shape, sizeJitter: 0.4 }; });
  const b = ed.options("brush").brush;
  assert.equal(typeof b, "object");
  assert.deepEqual([b.id, b.spacing, b.angle, b.shape.sizeJitter], ["hard-round", 0.5, 30, 0.4]);
  assert.equal(D.findBrush("hard-round").spacing, 0.1, "the library preset is untouched");
  st.setSize(64);
  assert.equal(ed.options("brush").size, 64);
  // the painting tool reads the edited brush
  const { presetOf } = await import("../../../image/doc/tools/paint-common.ts");
  assert.equal(presetOf(ed.toolContext(), "soft-round").spacing, 0.5);
  // a new preset from the current settings
  const n = ed.shared.brushPresets.length;
  await s.click(byLabel(s, "New brush preset from the current settings"));
  assert.equal(ed.shared.brushPresets.length, n + 1);
  const mine = ed.shared.brushPresets.at(-1);
  assert.deepEqual([mine.size, mine.spacing, mine.category], [64, 0.5, "My Brushes"]);
  assert.equal(ed.options("brush").brush, mine.id);
  // .abr (a v1 computed brush)
  const be16 = (v) => [(v >> 8) & 255, v & 255], be32 = (v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
  const computed = [...be32(0), ...be16(30), ...be16(19), ...be16(80), ...be16(45), ...be16(70)];
  const abr = new Uint8Array([...be16(1), ...be16(1), ...be16(1), ...be32(computed.length), ...computed]);
  const list = B.abrPresets(abr, "Old.abr");
  assert.equal(list[0].category, "Old");
  st.add(list);
  assert.ok(ed.shared.brushPresets.some((p) => p.category === "Old"));
  // delete own, keep built-ins
  assert.equal(st.remove("soft-round"), null);
  assert.ok(st.remove(mine.id));
  // the eraser's brush when the eraser is active
  ed.setTool("eraser");
  st.pick(D.findBrush("soft-round"));
  assert.equal(ed.options("eraser").brush, "soft-round");
  s.dispose();
});

test("Character panel: changes the active text layer (one undo step each), the Type tool without one", async () => {
  const C = await import("./panels/character.ts");
  const ed = editor();
  const s0 = renderTest(() => C.default(ed));
  await s0.flush();
  assert.ok(s0.sees("No text layer selected"));
  C.applyCharacter(ed, "x", { size: 10 });
  await s0.click(byLabel(s0, "Faux bold"));
  assert.equal(ed.options("type").weight, 700, "without a text layer the Type tool gets it");
  s0.dispose();

  const { e, l } = textLayer(ed);
  const s = renderTest(() => C.default(ed));
  await s.flush();
  assert.equal(C.currentChar(ed).size, 24);
  const steps = e.doc.history.steps.length;
  await s.click(byLabel(s, "Faux bold"));
  assert.equal(C.currentChar(ed).weight, 700);
  assert.equal(byLabel(s, "Faux bold").getAttribute("aria-pressed"), "true");
  await s.click(byLabel(s, "Underline"));
  assert.equal(C.currentChar(ed).underline, true);
  await s.click(byLabel(s, "All caps"));
  assert.equal(C.currentChar(ed).caps, "all");
  C.applyCharacter(ed, "Tracking", { tracking: 120 });
  assert.equal(C.currentChar(ed).tracking, 120);
  C.applyCharacter(ed, "Language", { lang: "tr" });
  assert.equal(l.text.char.lang, "tr");
  assert.equal(e.doc.history.steps.length, steps + 5, "one undo step each");
  ed.run("edit.undo"); ed.run("edit.undo"); ed.run("edit.undo"); ed.run("edit.undo"); ed.run("edit.undo");
  assert.equal(C.currentChar(ed).weight, 400, "undo restores");
  assert.notEqual(C.currentChar(ed).underline, true);
  s.dispose();
});

test("Character / Paragraph: a typing session's selection is the range, and joins its step", async () => {
  const C = await import("./panels/character.ts");
  const ed = editor();
  const { e, l } = textLayer(ed, "abcdef");
  const ctx = ed.toolContext();
  D.beginEdit(ctx, l, 0);
  ed.shared.typeSession.anchor = 0;
  ed.shared.typeSession.caret = 3;
  C.applyCharacter(ed, "Bold", { weight: 700 });
  D.commitType(ctx);
  const runs = e.doc.find(l.id).text.paragraphs[0].runs;
  assert.equal(runs[0].text, "abc");
  assert.equal(runs[0].style.weight, 700);
  assert.notEqual(runs[1]?.style.weight, 700);
});

test("Paragraph panel: alignment, indents, spacing, hyphenation with the Turkish sample", async () => {
  const P = await import("./panels/paragraph.ts");
  const C = await import("./panels/character.ts");
  const ed = editor();
  const { l } = textLayer(ed, "kitaplık çekmecelerinden");
  C.applyCharacter(ed, "Language", { lang: "tr" });
  const s = renderTest(() => P.default(ed));
  await s.flush();
  const center = s.all("[title]").find((b) => b.getAttribute("title") === "Center");
  await s.click(center);
  assert.equal(P.currentPara(ed).para.align, "center");
  P.applyParagraph(ed, "Indent", { indentLeft: 12, spaceAfter: 6 });
  assert.equal(l.text.paragraphs[0].style.indentLeft, 12);
  assert.equal(P.currentPara(ed).para.spaceAfter, 6);
  await s.flush();
  const sample = s.get(".m-pe-pa-word");
  assert.ok(sample, "hyphenation sample shown");
  assert.equal(sample.textContent, "çek·me·ce·le·rin·den", "Turkish syllables");
  await s.click(s.all("[role=switch]")[0]);
  assert.equal(P.currentPara(ed).para.hyphenate, false);
  ed.run("edit.undo");
  assert.equal(P.currentPara(ed).para.hyphenate, true);
  s.dispose();
});

test("Glyphs panel: blocks in the layer's font, search, insert at the end of the text, recently used", async () => {
  const Gl = await import("./panels/glyphs.ts");
  const ed = editor();
  assert.ok(Gl.searchGlyphs("U+20BA").includes("₺"));
  assert.ok(Gl.searchGlyphs("lira").includes("₺"));
  assert.ok(Gl.searchGlyphs("ok").includes("→"), "Turkish words");
  assert.equal(Gl.codeOf("ğ"), "U+011F");
  const { l } = textLayer(ed, "Fiyat 5");
  const s = renderTest(() => Gl.default(ed));
  await s.flush();
  assert.ok(s.all(".m-pe-gl-cell").length >= 12, "Turkish letters block");
  assert.ok(s.sees("Font: system-ui"));
  await s.click(s.get('[data-glyph="₺"]'));
  assert.equal(D.plainText(ed.doc.find(l.id).text), "Fiyat 5₺");
  assert.equal(ed.said(), "Inserted ₺ U+20BA");
  assert.ok(s.get(".is-recent [data-glyph=\"₺\"]"), "recently used");
  ed.run("edit.undo");
  assert.equal(D.plainText(ed.doc.find(l.id).text), "Fiyat 5");
  s.dispose();
});
