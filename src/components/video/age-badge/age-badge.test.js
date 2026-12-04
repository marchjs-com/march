import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
const { h, render, signal } = await import("../../../index.ts");
const { AgeBadge, ageTone } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("AgeBadge: the rating's tone, outline by default, one spoken sentence", () => {
  const m = mount(() => h(AgeBadge, { rating: "16+", descriptors: ["violence", "language"] }));
  const b = m.el.querySelector(".m-age");
  assert.ok(b.classList.contains("m-badge") && b.classList.contains("m-badge-danger") && b.classList.contains("m-age-outline") && b.classList.contains("m-age-md"));
  assert.equal(b.querySelector(".m-age-rating").textContent, "16+");
  assert.equal(b.querySelector(".m-age-desc").textContent, "violence, language");
  assert.ok(b.querySelector(".m-age-divider"));
  assert.equal(b.querySelector(".m-sr-only").textContent, "Rated 16+: violence, language");
  assert.equal(b.querySelector(".m-age-face").getAttribute("aria-hidden"), "true");
  m.dispose();
});

test("AgeBadge: the colour mapping (age and mpa)", () => {
  assert.equal(ageTone("0+"), "success");
  assert.equal(ageTone("G"), "success");
  assert.equal(ageTone("7+"), "info");
  assert.equal(ageTone("13+"), "warn");
  assert.equal(ageTone("18+"), "danger");
  assert.equal(ageTone("PG", "mpa"), "info");
  assert.equal(ageTone("PG-13", "mpa"), "warn");
  assert.equal(ageTone("R", "mpa"), "danger");
  assert.equal(ageTone("TV-MA"), "danger");
});

test("AgeBadge: locked, solid, glass, size, own label and texts, own tone, reactive rating", () => {
  const rating = signal("13+"), variant = signal("solid");
  const m = mount(() => h(AgeBadge, { rating, variant, size: "lg", locked: true, label: "Age 13 and up", labels: { locked: "Kid lock" }, class: "mine" }));
  const b = m.el.querySelector(".m-age");
  assert.ok(b.classList.contains("m-badge-solid") && b.classList.contains("m-age-lg") && b.classList.contains("is-locked") && b.classList.contains("mine"));
  assert.ok(b.classList.contains("m-badge-warn"));
  assert.ok(b.querySelector(".m-age-lock svg, .m-age-lock .m-icon"));
  assert.equal(b.querySelector(".m-age-locked").textContent, "Kid lock");
  assert.equal(b.querySelector(".m-sr-only").textContent, "Age 13 and up, Kid lock");
  assert.equal(b.querySelector(".m-age-desc"), null);
  rating.set("7+");
  variant.set("glass");
  assert.ok(b.classList.contains("m-badge-info") && b.classList.contains("m-age-glass") && !b.classList.contains("m-badge-solid"));
  m.dispose();
  const own = mount(() => h(AgeBadge, { rating: "18+", tone: "success" }));
  assert.ok(own.el.querySelector(".m-age").classList.contains("m-badge-success"));
  own.dispose();
});
