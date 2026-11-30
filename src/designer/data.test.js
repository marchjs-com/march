// march/designer data literals: what components draw from arrays and objects (nav links, footer links, pricing rows)
// is found by its text and edited in place: rename, add, duplicate, move, remove, in the array's own style.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseData, findStrings, itemOf, keyOf, setString, insertItem, removeItem, duplicateItem, moveItem, quoteString } from "./data.ts";

const MAIN = `import { SiteNav } from "march/landing";
const re = /["'[{]/g; // a regex is not a literal
const LINKS = [
  { label: "Neler var", href: "#p-features" }, { label: "Nasıl çalışır", href: "#p-story" },
  { label: "SSS", href: "#p-faq" },
]
export default function App() {
  return <div>
    <p>HADİ'ye katıl, {"bugün"} başla</p>
    <SiteNav links={LINKS} brand={{ name: "HADİ" }} actions={[{ label: "Giriş" }]} />
  </div>
}
`;
const PRICING = `export const PLANS = [
  { name: "HADİ", price: 0, features: ["Etkinlik keşfet", "Sohbet", { label: "Reklamsız", included: false }], cta: { label: "Ücretsiz katıl" } },
  { name: "Premium", price: { monthly: 999, yearly: 7999 / 12 }, features: ["Reklamsız"], cta: { label: "Premium'a geç" } },
]
`;
const COLUMN = `export const COLS = [
  "Bir",
  "İki",
]
`;

test("parseData: strings with exact ranges; JSX text and regexes are not literals; objects, arrays, nested", () => {
  const d = parseData(MAIN);
  const hits = findStrings(d, "Nasıl çalışır");
  assert.equal(hits.length, 1);
  assert.equal(MAIN.slice(hits[0].start, hits[0].end), `"Nasıl çalışır"`);
  assert.equal(keyOf(hits[0]), "label");
  const it = itemOf(hits[0]);
  assert.equal(it.index, 1);
  assert.equal(it.array.items.length, 3);
  assert.equal(findStrings(d, "HADİ'ye katıl,").length, 0, "JSX text is masked (its apostrophe is not a quote)");
  assert.equal(findStrings(d, "HADİ").length, 1, "the brand name in an attribute object");
  assert.equal(itemOf(findStrings(d, "HADİ")[0]), null, "a lone string: not in an array");
  assert.equal(itemOf(findStrings(d, "Giriş")[0]).index, 0, "an array written in a prop");
});

test("data edits: rename keeps the quote and escapes; add, duplicate, move and remove keep the array's style", () => {
  const d = parseData(MAIN), s = findStrings(d, "Nasıl çalışır")[0], it = itemOf(s);
  assert.ok(setString(MAIN, s, `Nasıl "çalışır"`).includes(String.raw`{ label: "Nasıl \"çalışır\"", href: "#p-story" }`));
  // inline array: a new element right after the one it follows, on its line
  const dup = duplicateItem(MAIN, it.array, 1);
  assert.ok(dup.source.includes(`{ label: "Nasıl çalışır", href: "#p-story" }, { label: "Nasıl çalışır", href: "#p-story" },\n  { label: "SSS"`), dup.source);
  const add = insertItem(MAIN, it.array, 3, `{ label: "Fiyatlar", href: "#p-pricing" }`);
  assert.ok(add.source.includes(`{ label: "SSS", href: "#p-faq" }, { label: "Fiyatlar", href: "#p-pricing" },\n]`), add.source);
  const up = moveItem(MAIN, it.array, 1, -1);
  assert.ok(up.source.indexOf("Nasıl çalışır") < up.source.indexOf("Neler var"));
  assert.equal(up.source.length, MAIN.length, "a move only swaps the two");
  assert.ok(removeItem(MAIN, it.array, 1).includes(`{ label: "Neler var", href: "#p-features" }, { label: "SSS", href: "#p-faq" },\n]`));
  assert.ok(removeItem(MAIN, it.array, 2).includes(`{ label: "Nasıl çalışır", href: "#p-story" },\n]`), "the last one, its trailing comma kept");
});

test("an array written one element per line keeps that style", () => {
  const d = parseData(COLUMN), it = itemOf(findStrings(d, "Bir")[0]);
  assert.equal(insertItem(COLUMN, it.array, 2, `"Üç"`).source, `export const COLS = [\n  "Bir",\n  "İki",\n  "Üç",\n]\n`);
  assert.equal(insertItem(COLUMN, it.array, 1, `"Bir buçuk"`).source, `export const COLS = [\n  "Bir",\n  "Bir buçuk",\n  "İki",\n]\n`);
  assert.equal(removeItem(COLUMN, it.array, 0), `export const COLS = [\n  "İki",\n]\n`);
});

test("a pricing feature row: a string in an inline array; add after it, Turkish characters intact", () => {
  const d = parseData(PRICING), s = findStrings(d, "Sohbet")[0], it = itemOf(s);
  assert.equal(it.node, s, "a plain string is its own element");
  const r = insertItem(PRICING, it.array, it.index + 1, quoteString("Görüntülü görüşme"));
  assert.ok(r.source.includes(`features: ["Etkinlik keşfet", "Sohbet", "Görüntülü görüşme", { label: "Reklamsız"`), r.source);
  assert.equal(r.source.slice(r.at, r.at + 19), `"Görüntülü görüşme"`);
  const apos = findStrings(d, "Premium'a geç")[0];
  assert.ok(setString(PRICING, apos, "Premium'a hemen geç").includes(`cta: { label: "Premium'a hemen geç" }`));
  assert.equal(findStrings(d, "7999").length, 0, "a price expression is code, not a literal");
});
