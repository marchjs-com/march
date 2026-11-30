import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document, window } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { locale, messages, loadLocale } = await import("../../../core/i18n.ts");
const { knownLocales, matchLocale, languageName, startLocale, savedLocale, LOCALE_KEY } = await import("../../../i18n/locales.ts");
const { LanguagePicker, _resetLanguagePicker } = await import("./index.ts");

const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const tick = () => new Promise((r) => setTimeout(r, 0));
const setNavLanguages = (list) => Object.defineProperty(globalThis.navigator, "languages", { value: list, configurable: true });
const clearStore = () => { try { window.localStorage.removeItem(LOCALE_KEY); } catch { /* no storage */ } };

test("matchLocale: exact, base language, another region, none", () => {
  assert.equal(matchLocale(["tr-TR"], ["en", "tr"]), "tr");
  assert.equal(matchLocale(["en-US"], ["en-GB", "de"]), "en-GB");
  assert.equal(matchLocale(["pt-BR", "de"], ["en", "de", "pt-BR"]), "pt-BR");
  assert.equal(matchLocale(["DE"], ["de"]), "de");
  assert.equal(matchLocale(["fi", "sv"], ["en", "tr"]), null);
  assert.equal(matchLocale(["ja", "de-AT"], ["de", "ja"]), "ja", "the first wanted language wins");
});

test("languageName: own name and the name in another language", () => {
  assert.equal(languageName("tr"), "Türkçe");
  assert.equal(languageName("tr", "en"), "Turkish");
  assert.equal(languageName("de"), "Deutsch");
  assert.equal(languageName("zz"), "zz");
});

test("knownLocales: the fallback plus every locale with messages or a lazy pack", () => {
  messages("de", { Hello: "Hallo" });
  loadLocale("ar", async () => ({ Hello: "مرحبا" }));
  const list = knownLocales();
  assert.equal(list[0], "en");
  assert.ok(list.includes("de") && list.includes("ar"));
});

test("startLocale: remembered choice, else the browser's language, else the default", async () => {
  clearStore();
  setNavLanguages(["fr-FR", "de-AT"]);
  assert.equal(await startLocale({ available: ["en", "de", "tr"] }), "de");
  assert.equal(locale(), "de");
  assert.equal(document.documentElement.getAttribute("lang"), "de");
  window.localStorage.setItem(LOCALE_KEY, "tr");
  assert.equal(await startLocale({ available: ["en", "de", "tr"] }), "tr", "a remembered choice wins");
  clearStore();
  setNavLanguages(["fi"]);
  assert.equal(await startLocale({ available: ["en", "tr"], default: "tr" }), "tr", "no match: the default");
  assert.equal(await startLocale({ available: ["en", "de"], detect: false }), "en", "detect off: the default (en)");
});

test("LanguagePicker menu: globe + code, radio entries in their own language, a pick applies and remembers", async () => {
  clearStore(); _resetLanguagePicker();
  setNavLanguages(["tr-TR"]);
  let changed = null;
  const [el, dispose] = mount(() => h(LanguagePicker, { languages: ["en", "tr", "de"], onChange: (c) => { changed = c; } }));
  await tick(); await tick();
  assert.equal(locale(), "tr", "first visit: the browser's language");
  const btn = el.querySelector("button.m-langpick-btn");
  assert.equal(btn.getAttribute("aria-label"), "Language");
  assert.equal(btn.querySelector(".m-langpick-code").textContent, "TR");
  assert.ok(btn.querySelector("svg"), "the globe is drawn as an icon");
  assert.doesNotMatch(btn.textContent, /object/, "no object written as text");
  btn.click(); await tick();
  const items = [...document.querySelectorAll('.m-langpick-panel [role="menuitemradio"]')];
  assert.equal(items.length, 3);
  assert.deepEqual(items.map((i) => i.getAttribute("aria-checked")), ["false", "true", "false"]);
  const de = items[2];
  assert.equal(de.querySelector("[lang]").getAttribute("lang"), "de");
  assert.match(de.textContent, /Deutsch/);
  de.click(); await tick(); await tick();
  assert.equal(locale(), "de");
  assert.equal(changed, "de");
  assert.equal(savedLocale(), "de");
  assert.equal(btn.querySelector(".m-langpick-code").textContent, "DE");
  dispose();
});

test("LanguagePicker: auto runs once per page, persist false remembers nothing, list variant marks the current", async () => {
  clearStore(); _resetLanguagePicker();
  setNavLanguages(["en-US"]);
  const [el, dispose] = mount(() => [h(LanguagePicker, { languages: ["en", "tr"], persist: false }), h(LanguagePicker, { variant: "list", languages: ["en", "tr"], names: "native", order: "name", persist: false })]);
  await tick(); await tick();
  assert.equal(locale(), "en");
  const nav = el.querySelector("nav.m-langpick-list");
  assert.equal(nav.getAttribute("aria-label"), "Language");
  const links = [...nav.querySelectorAll(".m-langpick-link")];
  assert.deepEqual(links.map((l) => l.getAttribute("lang")), ["en", "tr"]);
  assert.equal(links[0].getAttribute("aria-current"), "true");
  links[1].click(); await tick(); await tick();
  assert.equal(locale(), "tr");
  assert.equal(links[1].getAttribute("aria-current"), "true");
  assert.equal(links[0].getAttribute("aria-current"), null);
  assert.equal(savedLocale(), null, "persist false: nothing stored");
  dispose();
});

test("LanguagePicker: names, order, flags, trigger name, auto off", async () => {
  _resetLanguagePicker();
  locale.set("en");
  const [el, dispose] = mount(() => h(LanguagePicker, { auto: false, trigger: "name", flags: true, order: "name", names: "local",
    languages: [{ code: "tr", flag: "TR*" }, { code: "de" }, { code: "en", label: "English (UK)", sub: false }] }));
  await tick();
  assert.equal(locale(), "en", "auto off: nothing applied");
  const btn = el.querySelector("button.m-langpick-btn");
  assert.equal(btn.querySelector(".m-langpick-name").textContent, "English (UK)");
  btn.click(); await tick();
  const items = [...document.querySelectorAll('.m-langpick-panel [role="menuitemradio"]')];
  assert.deepEqual(items.map((i) => i.querySelector("[lang]").textContent), ["English (UK)", "German", "Turkish"], "local names, alphabetical");
  assert.equal(items[2].querySelector(".m-langpick-flag").textContent, "TR*");
  dispose();
});

test("LanguagePicker icon: true or unset draws the globe, false none (with the code alone)", async () => {
  _resetLanguagePicker();
  const [el, dispose] = mount(() => [h(LanguagePicker, { auto: false, icon: true, languages: ["en"] }), h(LanguagePicker, { auto: false, icon: false, languages: ["en"] })]);
  const [withIcon, without] = el.querySelectorAll("button.m-langpick-btn");
  assert.ok(withIcon.querySelector("svg"));
  assert.equal(without.querySelector("svg"), null);
  assert.equal(without.querySelector(".m-langpick-code").textContent, "EN");
  assert.doesNotMatch(withIcon.textContent + without.textContent, /true|false|object/);
  dispose();
});

test("LanguagePicker select: a native select of the languages, a choice applies and remembers", async () => {
  clearStore(); _resetLanguagePicker();
  locale.set("en");
  const [el, dispose] = mount(() => h(LanguagePicker, { variant: "select", auto: false, languages: ["en", "tr"] }));
  const sel = el.querySelector("select.m-langpick");
  assert.equal(sel.getAttribute("aria-label"), "Language");
  assert.deepEqual([...sel.querySelectorAll("option")].map((o) => o.getAttribute("value")), ["en", "tr"]);
  assert.equal(sel.selectedIndex, 0);
  sel.selectedIndex = 1; sel.dispatchEvent(new Event("change", { bubbles: true }));
  await tick(); await tick();
  assert.equal(locale(), "tr");
  assert.equal(savedLocale(), "tr");
  dispose();
});
