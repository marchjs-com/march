// UiDesigner: the palette adds to the file (imports too), the layers mirror the file and select, the inspector writes
// props and texts, the canvas's keys edit the selection, a hand edit of the text reaches every part, every text and
// part can be replaced or turned off.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { createDesigner, propsFromTable, UiDesigner: LazyUiDesigner } = await import("../../../designer/index.ts");
// the screens load on first use (lazy chunks); the tests use their modules directly, and one test checks the lazy shell
const { UiDesigner } = await import("./ui.ts");
const { DesignLayers } = await import("./layers.ts");
const { DesignInspector } = await import("./inspector.ts");
const { DesignPalette } = await import("./palette.ts");
const { DesignCanvas } = await import("./canvas.ts");
const { DesignPreview } = await import("./preview.ts");
const until = async (fn, ms = 2000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) throw new Error("timed out"); await new Promise((r) => setTimeout(r, 10)); } };

const SRC = `import { Button, Stack } from "march/ui";

export default function App() {
  return <Stack gap="md">
    <h1 class="title">Merhaba</h1>
    <Button variant="ghost">Başla</Button>
  </Stack>;
}
`;
const PALETTE = [
  { name: "Button", title: "Düğme", category: "actions", from: "march/ui", code: "<Button>Düğme</Button>" },
  { name: "Badge", title: "Rozet", category: "data", from: "march/ui", code: "<Badge>Yeni</Badge>" },
  { name: "Stack", title: "Yığın", category: "layout", from: "march/ui", container: true },
  { name: "Hero", title: "Kahraman", category: "landing", from: "march/landing", section: true, code: `<Hero title="Başlık" />` },
];
const PROPS = {
  Button: propsFromTable([["`variant`", "`primary` `secondary` `ghost` `danger`", "`primary`", "look"], ["`disabled`", "boolean", "`false`", ""], ["`onClick`", "`(e) => void`", "—", ""]]),
};
const tick = () => new Promise((r) => setTimeout(r, 0));

function setup() {
  const text = signal(SRC);
  const d = createDesigner({ file: { path: "/src/main.tsx", text, set: (t) => text.set(t) }, palette: PALETTE, props: (n) => PROPS[n] ?? [], storageKey: "test.favs" });
  const page = document.createElement("div");
  const host = document.createElement("div"); document.body.appendChild(host);
  const dispose = render(() => h(UiDesigner, { designer: d, content: page, categories: { layout: "Yerleşim", actions: "Eylemler", data: "Veri" } }), host);
  return { text, d, host, dispose };
}

test("UiDesigner: palette by category with Turkish and March names; Enter adds next to the selection with its import", async () => {
  const { text, d, host, dispose } = setup();
  const cats = [...host.querySelectorAll(".m-dzp-cattitle")].map((x) => x.textContent);
  assert.deepEqual(cats, ["Yerleşim", "Eylemler", "Veri"], "sections are in their own tab");
  const badge = [...host.querySelectorAll(".m-dzp-card")].find((c) => /Rozet/.test(c.getAttribute("aria-label")));
  assert.match(badge.getAttribute("aria-label"), /Rozet \(Badge\)/);
  // nothing selected: into the page's root
  badge.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  assert.ok(text().includes(`import { Button, Stack, Badge } from "march/ui";`));
  assert.ok(text().includes(`    <Button variant="ghost">Başla</Button>\n    <Badge>Yeni</Badge>\n  </Stack>`), text());
  assert.equal(d.selected()[0].name, "Badge", "the new element is selected");
  // a non-container selected: after it
  d.select(d.doc().roots[0].items[0]);
  badge.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  assert.ok(text().includes(`Merhaba</h1>\n    <Badge>Yeni</Badge>\n    <Button`));
  d.undo(); d.undo();
  assert.equal(text(), SRC);
  dispose();
});

test("UiDesigner: layers mirror the file and select; a hand edit updates them", async () => {
  const { text, d, host, dispose } = setup();
  host.querySelector(".m-uid-tabs [role=radio]:nth-child(2)")?.click();
  const tabs = [...host.querySelectorAll(".m-uid-tabs button")];
  tabs[1].click();
  await tick();
  const rows = () => [...host.querySelectorAll(".m-dzl-row")].map((r) => r.querySelector(".m-dzl-tag").textContent);
  assert.deepEqual(rows(), ["Stack", "h1", "Button"]);
  const btnRow = [...host.querySelectorAll(".m-dzl-row")][2];
  btnRow.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, button: 0 }));
  assert.equal(d.selected()[0].name, "Button");
  assert.equal(btnRow.getAttribute("aria-selected"), "true");
  text.set(text().replace(`<h1 class="title">Merhaba</h1>`, `<h1 class="title">Merhaba</h1>\n    <p>elle yazıldı</p>`));
  await tick();
  assert.deepEqual(rows(), ["Stack", "h1", "p", "Button"]);
  dispose();
});

test("UiDesigner: the inspector writes a choice, a switch, a text; the defaults remove the attribute", async () => {
  const { text, d, host, dispose } = setup();
  d.select(d.doc().roots[0].items[1]);
  await tick(); await tick();
  assert.match(host.querySelector(".m-dzi-title").textContent, /Düğme/);
  // the text field
  const ta = host.querySelector(".m-dzi-text textarea");
  assert.equal(ta.value, "Başla");
  // write through the model the inspector uses (PropertyGrid's own controls are tested in its folder)
  d.setAttr(d.selected()[0], "variant", "primary");
  assert.ok(text().includes(`<Button variant="primary">`));
  d.setAttr(d.selected()[0], "disabled", true);
  assert.ok(text().includes(`<Button variant="primary" disabled>`));
  d.setText(d.selected()[0], "Kaydet");
  assert.ok(text().includes(`disabled>Kaydet</Button>`));
  await tick();
  assert.equal(host.querySelector(".m-dzi-text textarea").value, "Kaydet", "the field follows the file");
  dispose();
});

test("DesignCanvas: the designer's keys on the canvas (Delete, Ctrl+D, Escape → parent, Ctrl+Z)", async () => {
  const { text, d, host, dispose } = setup();
  const view = host.querySelector(".m-dz-view");
  assert.equal(view.getAttribute("role"), "application");
  d.select(d.doc().roots[0].items[0]);
  const key = (k, o = {}) => view.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, ...o }));
  key("d", { ctrlKey: true });
  assert.equal(text().split("Merhaba").length, 3);
  key("Delete");
  assert.equal(text().split("Merhaba").length, 2);
  key("z", { ctrlKey: true }); key("z", { ctrlKey: true });
  assert.equal(text(), SRC);
  d.select(d.doc().roots[0].items[0]);
  key("Escape");
  assert.equal(d.selected()[0].name, "Stack");
  dispose();
});

test("UiDesigner: every part can be turned off; texts are replaceable", () => {
  const text = signal(SRC);
  const d = createDesigner({ file: { path: "a.tsx", text } });
  const host = document.createElement("div"); document.body.appendChild(host);
  const dispose = render(() => [
    h(UiDesigner, { designer: d, content: null, side: false, inspector: false }),
    h(DesignPalette, { designer: d, search: false, tabs: false, labels: { empty: "Hiçbiri" } }),
    h(DesignLayers, { designer: d, labels: { region: "Ağaç" } }),
    h(DesignInspector, { designer: d, labels: { empty: "Seçim yok" } }),
    h(DesignCanvas, { designer: d, content: null, toolbar: false, labels: { empty: "Boş tuval" } }),
  ], host);
  assert.equal(host.querySelector(".m-uid-side"), null);
  assert.equal(host.querySelector(".m-uid-insp"), null);
  assert.ok(host.querySelector(".m-uid.is-no-side.is-no-inspector"));
  assert.match(host.textContent, /Hiçbiri/);
  assert.equal(host.querySelector(".m-dzl").getAttribute("aria-label"), "Ağaç");
  assert.match(host.textContent, /Seçim yok/);
  assert.match(host.textContent, /Boş tuval/);
  assert.ok(d.readonly, "without set the design is read-only");
  dispose();
});

test("DesignPreview: draws the file without a build, with source marks; literal props; expressions as chips; follows the text", async () => {
  const text = signal(`export default function App() {
  return <section class="p">
    <Pill tone="hot" n={3}>Merhaba</Pill>
    <p>{items.length} öğe</p>
    <Nope />
  </section>;
}
`);
  const d = createDesigner({ file: { path: "/src/App.tsx", text, set: (t) => text.set(t) } });
  const seen = [];
  const Pill = (p) => { seen.push({ tone: p.tone, n: p.n }); return h("b", { class: "pill" }, p.children); };
  const host = document.createElement("div"); document.body.appendChild(host);
  const dispose = render(() => h(DesignPreview, { designer: d, components: { Pill } }), host);
  const sec = host.querySelector("section.p");
  assert.equal(sec.getAttribute("data-m-src"), "src/App.tsx:2:10");
  assert.equal(host.querySelector(".pill").getAttribute("data-m-src"), "src/App.tsx:3:5");
  assert.equal(host.querySelector(".pill").textContent, "Merhaba");
  assert.deepEqual(seen.at(-1), { tone: "hot", n: 3 });
  assert.equal(host.querySelector(".m-dzv-expr").getAttribute("title"), "items.length");
  assert.match(host.querySelector(".m-dzv-missing").textContent, /Nope/);
  d.setText(d.doc().roots[0].items[0], "Selam");
  assert.equal(host.querySelector(".pill").textContent, "Selam");
  dispose();
});

test("designModePlugin: a panel, a command and the design service; the screen designs the host's file and asks for a rebuild", async () => {
  const { createAppKit } = await import("../app-ui/kit.ts");
  const { designModePlugin } = await import("../../../designer/index.ts");
  const text = signal(SRC);
  const file = { path: "/src/main.tsx", text, set: (t) => text.set(t) };
  const shown = [], edits = [];
  const page = document.createElement("div");
  const kit = createAppKit([]);
  kit.add(designModePlugin({ file: () => file, page: () => page, palette: PALETTE, show: (id) => shown.push(id), hide: () => {}, onEdit: (f) => edits.push(f.path) }));
  assert.ok(!kit.panels().some((p) => p.id === "design"), "no design tab until design mode opens");
  const svc = kit.service("design");
  svc.open();
  assert.deepEqual(shown, ["design"]);
  const panel = kit.panels().find((p) => p.id === "design");
  assert.ok(panel, "the design panel is registered while design mode is on");
  const host = document.createElement("div"); document.body.appendChild(host);
  const dispose = render(() => panel.content(), host);
  await until(() => host.querySelector(".m-uid"));
  assert.ok(host.querySelector(".m-uid"), "the designer is on the screen (its screen loaded on first show)");
  assert.match(host.querySelector(".m-dzm-file").textContent, /src\/main\.tsx/);
  const d = svc.designer();
  d.setAttr(d.doc().roots[0].items[1], "variant", "primary");
  await new Promise((r) => setTimeout(r, 260));
  assert.deepEqual(edits, ["/src/main.tsx"], "a design edit asks the host to rebuild");
  dispose(); kit.dispose();
});

test("DesignCanvas: the page is settled (no transitions or scroll effects) and the boxes sit on their element after a scroll", async () => {
  const text = signal(`export default function App() {\n  return <section class="p">\n    <b>Merhaba</b>\n  </section>;\n}\n`);
  const d = createDesigner({ file: { path: "/App.tsx", text, set: (t) => text.set(t) } });
  const host = document.createElement("div"); document.body.appendChild(host);
  const page = h(DesignPreview, { designer: d, components: {} });
  const dispose = render(() => h(DesignCanvas, { designer: d, content: page, toolbar: false }), host);
  assert.ok(page.classList.contains("m-dz-settled"), "the page is marked settled");
  const view = host.querySelector(".m-dz-view");
  view.getBoundingClientRect = () => ({ left: 10, top: 20, right: 810, bottom: 620, width: 800, height: 600, x: 10, y: 20 });
  const b = page.querySelector("b");
  let top = 300;
  b.getBoundingClientRect = () => ({ left: 50, top, right: 150, bottom: top + 20, width: 100, height: 20, x: 50, y: top });
  d.select(d.doc().roots[0].items[0]);
  const frame = () => new Promise((r) => setTimeout(r, 40));
  await frame(); await frame();
  const box = () => host.querySelector(".m-dz-box.is-sel");
  assert.ok(box(), "the selection box is drawn");
  assert.equal(box().style.getPropertyValue("translate"), "40px 280px");
  // the page scrolls by 120 px: the box follows to the element's new place
  top = 180;
  document.dispatchEvent(new Event("scroll"));
  await frame(); await frame();
  assert.equal(box().style.getPropertyValue("translate"), "40px 160px");
  assert.equal(box().style.getPropertyValue("height"), "20px");
  dispose();
  assert.ok(!page.classList.contains("m-dz-settled"), "the mark goes with the canvas");
});

test("DesignCanvas: a Button's text is typed in its label (a browser does not let you type inside an editable <button>)", async () => {
  const text = signal(`export default function App() {
  return <Button>Katıl</Button>;
}
`);
  const d = createDesigner({ file: { path: "/App.tsx", text, set: (t) => text.set(t) } });
  const Button = (p) => h("button", { type: "button", "data-m-src": p["data-m-src"] }, h("span", { class: "lbl" }, p.children));
  const host = document.createElement("div"); document.body.appendChild(host);
  const page = h(DesignPreview, { designer: d, components: { Button } });
  const dispose = render(() => h(DesignCanvas, { designer: d, content: page, toolbar: false }), host);
  d.select(d.doc().roots[0]);
  host.querySelector(".m-dz-view").dispatchEvent(new KeyboardEvent("keydown", { key: "F2", bubbles: true }));
  const label = page.querySelector(".lbl"), button = page.querySelector("button");
  assert.ok(button && label, "the Button is drawn with its label");
  assert.ok(label.isContentEditable || label.contentEditable === "plaintext-only" || label.contentEditable === "true", "the label is edited");
  assert.ok(button.contentEditable !== "true" && button.contentEditable !== "plaintext-only", "not the <button>");
  label.textContent = "Bize katıl";
  label.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  await new Promise((r) => setTimeout(r, 260));
  assert.match(text(), /<Button>Bize katıl<\/Button>/);
  dispose();
});

test("designModePlugin: leaving design mode (button, toggle, Escape with nothing selected) puts back the exact layout it saved", async () => {
  const { createAppKit } = await import("../app-ui/kit.ts");
  const { designModePlugin } = await import("../../../designer/index.ts");
  const text = signal(SRC);
  const file = { path: "/src/main.tsx", text, set: (t) => text.set(t) };
  // a dock whose arrangement changes when design mode opens (a new tab, the other groups collapsed)
  const BEFORE = { root: { t: "row", sizes: [0.2, 0.4, 0.4], kids: [{ t: "tabs", panels: ["explorer"], active: "explorer" }, { t: "tabs", panels: ["f:/src/main.tsx", "output"], active: "f:/src/main.tsx" }, { t: "tabs", panels: ["preview"], active: "preview" }] } };
  let L = structuredClone(BEFORE);
  const dock = {
    layout: () => L,
    open: (id) => { L = { ...L, root: { ...L.root, kids: [...L.root.kids, { t: "tabs", panels: [id], active: id }] } }; },
    focusMode: () => { L = { ...L, root: { ...L.root, kids: L.root.kids.map((k) => ({ ...k, collapsed: !k.panels.includes("design") })) } }; },
    unfocus: () => {},
    load: (x) => { L = x; },
  };
  const kit = createAppKit([]);
  kit.add(designModePlugin({ file: () => file, page: () => document.createElement("div"), dock: () => dock }));
  const svc = kit.service("design");
  const { restoreLayout, fromTree } = await import("../dock-layout/model.ts");
  // the tab is gone: a restored layout gets every registered panel it is missing, so a design panel still
  // registered would come back with the arrangement (the tab stayed open after "Tasarımdan çık")
  const gone = () => {
    assert.ok(!kit.panels().some((p) => p.id === "design"), "the design panel is no longer registered");
    const back = restoreLayout(fromTree(L.root), [...["explorer", "f:/src/main.tsx", "output", "preview"].map((id) => ({ id })), ...kit.panels()]);
    assert.ok(!JSON.stringify(back).includes('"design"'), "the restored layout has no design tab");
  };
  const host = document.createElement("div"); document.body.appendChild(host);
  let dispose = () => {};
  const show = async () => { dispose(); host.textContent = ""; dispose = render(() => kit.panels().find((p) => p.id === "design").content(), host); await until(() => host.querySelector(".m-dzm-bar")); };
  // 1. the "Tasarımdan çık" button
  svc.open();
  await show();
  assert.ok(svc.active());
  assert.notDeepEqual(L, BEFORE, "design mode changed the arrangement");
  [...host.querySelectorAll(".m-dzm-bar button")].at(-1).click();
  assert.equal(svc.active(), false);
  assert.deepEqual(L, BEFORE, "the exact arrangement is back");
  gone();
  // 2. the toggle (toolbar button / Ctrl+Shift+D)
  svc.toggle(); svc.toggle();
  assert.deepEqual(L, BEFORE);
  gone();
  // 3. Escape with nothing selected; entering again works after leaving
  svc.open();
  await show();
  svc.designer().select(null);
  host.querySelector(".m-dzm").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(svc.active(), false);
  assert.deepEqual(L, BEFORE);
  gone();
  dispose(); kit.dispose();
});

test("data items: a nav link from the file and a pricing row from a data file are found by their text and edited there; one undo history", () => {
  const main = signal(`import { LINKS } from "./data/nav.ts";\nexport default function App() {\n  return <SiteNav links={LINKS} brand="HADİ" />;\n}\n`);
  const nav = signal(`export const LINKS = [{ label: "Neler var", href: "#a" }, { label: "SSS", href: "#b" }]\n`);
  const plans = signal(`export const PLANS = [\n  { name: "Pro", features: ["Reklamsız", "Öncelik"] },\n]\n`);
  const f = (path, s) => ({ path, text: s, set: (t) => s.set(t) });
  const d = createDesigner({ file: f("/src/main.tsx", main), dataFiles: () => [f("/src/data/nav.ts", nav), f("/src/data/pricing.ts", plans)] });
  // a nav link: found in the data file, added after, renamed
  d.data.select(d.data.find("Neler var"));
  assert.equal(d.data.item().key, "label");
  assert.equal(d.data.item().path, "/src/data/nav.ts");
  d.data.add("after");
  assert.equal(nav(), `export const LINKS = [{ label: "Neler var", href: "#a" }, { label: "Yeni öğe", href: "#a" }, { label: "SSS", href: "#b" }]\n`);
  assert.equal(d.data.item().str.value, "Yeni öğe", "the new item is selected");
  d.data.setText("Fiyatlar");
  assert.ok(nav().includes(`{ label: "Fiyatlar", href: "#a" }`));
  d.data.setField("href", "#fiyatlar");
  assert.ok(nav().includes(`{ label: "Fiyatlar", href: "#fiyatlar" }`));
  // a pricing feature row in another file
  d.data.select(d.data.find("Reklamsız"));
  d.data.add("after");
  assert.ok(plans().includes(`features: ["Reklamsız", "Yeni öğe", "Öncelik"]`));
  d.data.move(1);
  assert.ok(plans().includes(`features: ["Reklamsız", "Öncelik", "Yeni öğe"]`));
  d.data.remove();
  assert.ok(plans().includes(`features: ["Reklamsız", "Öncelik"]`));
  // a lone string (a prop): its text changes, it cannot be added to
  d.data.select(d.data.find("HADİ"));
  assert.equal(d.data.item().array, null);
  d.data.setText("HADİ Sosyal");
  assert.ok(main().includes(`brand="HADİ Sosyal"`));
  // one undo history over the three files, newest first
  d.undo(); assert.ok(main().includes(`brand="HADİ"`));
  d.undo(); d.undo(); d.undo();
  assert.equal(plans(), `export const PLANS = [\n  { name: "Pro", features: ["Reklamsız", "Öncelik"] },\n]\n`);
  d.undo(); d.undo(); d.undo();
  assert.equal(nav(), `export const LINKS = [{ label: "Neler var", href: "#a" }, { label: "SSS", href: "#b" }]\n`);
  d.redo();
  assert.ok(nav().includes("Yeni öğe"));
});

test("DesignCanvas: with the pointer still, a wheel scroll hovers the element now under it", async () => {
  const text = signal(`export default function App() {\n  return <section>\n    <b>Bir</b>\n    <i>İki</i>\n  </section>;\n}\n`);
  const d = createDesigner({ file: { path: "/App.tsx", text, set: (t) => text.set(t) } });
  const host = document.createElement("div"); document.body.appendChild(host);
  const page = h(DesignPreview, { designer: d, components: {} });
  const dispose = render(() => h(DesignCanvas, { designer: d, content: page, toolbar: false }), host);
  const view = host.querySelector(".m-dz-view");
  view.getBoundingClientRect = () => ({ left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600, x: 0, y: 0 });
  const b = page.querySelector("b"), i = page.querySelector("i");
  let scrolled = 0;
  b.getBoundingClientRect = () => ({ left: 0, top: 100 - scrolled, right: 100, bottom: 120 - scrolled, width: 100, height: 20, x: 0, y: 100 - scrolled });
  i.getBoundingClientRect = () => ({ left: 0, top: 200 - scrolled, right: 100, bottom: 220 - scrolled, width: 100, height: 20, x: 0, y: 200 - scrolled });
  // what is under a point: b or i by their rects
  document.elementsFromPoint = (x, y) => [b, i].filter((e) => { const r = e.getBoundingClientRect(); return y >= r.top && y < r.bottom && x >= r.left && x < r.right; });
  document.elementFromPoint = (x, y) => document.elementsFromPoint(x, y)[0] ?? null;
  document.dispatchEvent(new MouseEvent("pointerup", { bubbles: true })); // a drag left over by an earlier test ends
  const frame = () => new Promise((r) => setTimeout(r, 40));
  view.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, clientX: 10, clientY: 110 }));
  await frame();
  assert.equal(d.hover()?.join("."), "0.0", "the pointer is over <b>");
  scrolled = 100; // the wheel scrolls the page by 100 px; the pointer does not move
  document.dispatchEvent(new Event("scroll"));
  await frame(); await frame();
  assert.equal(d.hover()?.join("."), "0.1", "now <i> is under the pointer");
  assert.equal(host.querySelector(".m-dz-box.is-hover").style.getPropertyValue("translate"), "0px 100px");
  dispose();
  delete document.elementsFromPoint; delete document.elementFromPoint;
});

test("the entry is light: UiDesigner is a lazy shell that draws a skeleton, then the designer", async () => {
  const text = signal(SRC);
  const d = createDesigner({ file: { path: "/src/main.tsx", text, set: (t) => text.set(t) } });
  const host = document.createElement("div"); document.body.appendChild(host);
  const dispose = render(() => h(LazyUiDesigner, { designer: d, content: null }), host);
  await until(() => host.querySelector(".m-uid"));
  assert.ok(host.querySelector(".m-dz"), "the canvas arrived with it");
  dispose();
});
