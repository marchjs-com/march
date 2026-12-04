import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { configureConsent, consent } = await import("../../../managers/consent/index.ts");
configureConsent({ storage: null });
const { SafeEmbed, embedHue } = await import("./index.ts");
const E = await import("../../../media-lib/embed.ts");
const mount = (props) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(() => h(SafeEmbed, props), el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));
const YT = "aqz-KE-bpKQ";

test("parseEmbed: every common YouTube form, strict ids", () => {
  const v = (u) => E.parseEmbed(u);
  assert.deepEqual(v(`https://www.youtube.com/watch?v=${YT}`), { provider: "youtube", id: YT, kind: "video" });
  assert.deepEqual(v(`youtu.be/${YT}?t=1m30s`), { provider: "youtube", id: YT, kind: "video", start: 90 });
  assert.equal(v(`https://m.youtube.com/watch?v=${YT}&start=42`).start, 42);
  assert.equal(v(`https://music.youtube.com/watch?v=${YT}#t=2m`).start, 120);
  assert.equal(v(`https://www.youtube.com/shorts/${YT}`).kind, "short");
  assert.equal(v(`https://www.youtube-nocookie.com/embed/${YT}`).id, YT);
  assert.equal(v(`https://www.youtube.com/live/${YT}`).id, YT);
  assert.deepEqual(v("https://www.youtube.com/playlist?list=PL1234567890abc"), { provider: "youtube", id: "PL1234567890abc", list: "PL1234567890abc", kind: "playlist" });
  assert.equal(v(`https://www.youtube.com/watch?v=${YT}&list=PL1234567890abc`).list, "PL1234567890abc");
  for (const bad of ["https://www.youtube.com/watch?v=short", "https://www.youtube.com/watch?v=aqz-KE-bpKQ<x", "https://evil.com/watch?v=aqz-KE-bpKQ",
    "https://youtube.com.evil.com/watch?v=aqz-KE-bpKQ", "javascript:alert(1)", "", null, "https://www.youtube.com/channel/abc"]) assert.equal(v(bad), null, String(bad));
});

test("parseEmbed: Vimeo pages, player links and private hashes", () => {
  const v = (u) => E.parseEmbed(u);
  assert.deepEqual(v("https://vimeo.com/1084537"), { provider: "vimeo", id: "1084537", kind: "video" });
  assert.deepEqual(v("https://vimeo.com/1084537/abc123def0"), { provider: "vimeo", id: "1084537", kind: "video", hash: "abc123def0" });
  assert.equal(v("https://player.vimeo.com/video/1084537?h=abc123def0").hash, "abc123def0");
  assert.equal(v("https://vimeo.com/channels/staffpicks/1084537").id, "1084537");
  assert.equal(v("https://vimeo.com/1084537#t=1m5s").start, 65);
  for (const bad of ["https://vimeo.com/abc", "https://vimeo.com/1084537/<x>", "https://player.vimeo.com/video/1084537?h=zz!", "https://vimeo.com/1084537/a/b"]) assert.equal(v(bad), null, bad);
});

test("embedUrl: privacy hosts, options, fixed origins; providers can be added but not replaced", () => {
  const yt = E.parseEmbed(`https://youtu.be/${YT}?t=90`);
  const u = new URL(E.embedUrl(yt, { autoplay: true, captions: true, lang: "tr", muted: true, loop: true }));
  assert.equal(u.origin, "https://www.youtube-nocookie.com");
  assert.equal(u.pathname, `/embed/${YT}`);
  for (const [k, val] of [["start", "90"], ["autoplay", "1"], ["mute", "1"], ["loop", "1"], ["playlist", YT], ["cc_load_policy", "1"], ["hl", "tr"]]) assert.equal(u.searchParams.get(k), val, k);
  assert.ok(E.embedUrl(yt, { privacy: false }).startsWith("https://www.youtube.com/embed/"));
  const vm = E.embedUrl(E.parseEmbed("https://vimeo.com/1084537/abc123def0"), { start: 30 });
  assert.equal(vm, "https://player.vimeo.com/video/1084537?h=abc123def0&dnt=1#t=30s");
  assert.deepEqual([...E.EMBED_ORIGINS], ["https://www.youtube-nocookie.com", "https://player.vimeo.com"]);
  assert.equal(E.embedPageUrl(E.parseEmbed(`https://www.youtube.com/shorts/${YT}`)), `https://www.youtube.com/shorts/${YT}`);

  assert.throws(() => E.registerEmbedProvider({ id: "youtube", label: "x", origin: "https://x.test", match: () => null, embedUrl: () => "" }));
  const off = E.registerEmbedProvider({
    id: "clips", label: "Clips", origin: "https://player.clips.test",
    match: (url) => (url.hostname === "clips.test" && /^\/v\/\d+$/.test(url.pathname) ? { id: url.pathname.slice(3), kind: "video" } : null),
    embedUrl: (info) => (info.id === "666" ? `https://elsewhere.test/${info.id}` : `https://player.clips.test/e/${info.id}`),
  });
  assert.equal(E.embedUrl(E.parseEmbed("https://clips.test/v/42")), "https://player.clips.test/e/42");
  assert.equal(E.embedUrl(E.parseEmbed("https://clips.test/v/666")), null, "an address off the fixed origin is refused");
  assert.ok(E.embedOrigins().includes("https://player.clips.test"));
  off();
  assert.equal(E.parseEmbed("https://clips.test/v/42"), null);
});

test("SafeEmbed step 1: nothing from the provider, a generated poster, the notice and a named Play button", () => {
  const { el, dispose } = mount({ url: `https://www.youtube.com/watch?v=${YT}`, title: "Big Buck Bunny", duration: 634 });
  assert.equal(el.querySelector("iframe"), null);
  assert.equal(el.querySelector("img"), null, "no thumbnail request by default");
  assert.equal(el.querySelector(".m-embed-title").textContent, "Big Buck Bunny");
  assert.equal(el.querySelector(".m-embed-time").textContent, "10:34");
  assert.equal(el.querySelector(".m-embed-provider").textContent, "YouTube");
  assert.match(el.querySelector(".m-embed-notice").textContent, /loads content from YouTube; it may set cookies/);
  assert.equal(el.querySelector(".m-embed-link").getAttribute("href"), "https://policies.google.com/privacy");
  const btn = el.querySelector(".m-embed-play");
  assert.equal(btn.getAttribute("aria-label"), "Play video: Big Buck Bunny, loads from YouTube");
  assert.equal(btn.getAttribute("aria-describedby"), el.querySelector(".m-embed-notice").getAttribute("id"));
  assert.equal(el.querySelector(".m-embed").getAttribute("role"), "region");
  assert.equal(typeof embedHue(YT), "number");
  dispose();
});

test("SafeEmbed step 2: Play creates the frame on the privacy host with tight attributes; load calls onLoad", async () => {
  const seen = [];
  const { el, dispose } = mount({ url: `https://youtu.be/${YT}`, title: "Big Buck Bunny", motion: false, onActivate: (how) => seen.push(how), onLoad: () => seen.push("load") });
  el.querySelector(".m-embed-play").dispatchEvent(new Event("click", { bubbles: true }));
  const f = el.querySelector("iframe");
  assert.ok(f);
  assert.ok(f.getAttribute("src").startsWith(`https://www.youtube-nocookie.com/embed/${YT}?`));
  assert.match(f.getAttribute("src"), /autoplay=1/);
  assert.equal(f.getAttribute("referrerpolicy"), "strict-origin-when-cross-origin");
  assert.equal(f.getAttribute("allow"), "autoplay; encrypted-media; picture-in-picture; fullscreen");
  assert.equal(f.getAttribute("sandbox"), "allow-scripts allow-same-origin allow-presentation allow-popups");
  assert.equal(f.getAttribute("title"), "Big Buck Bunny");
  assert.equal(f.getAttribute("loading"), "lazy");
  assert.equal(el.querySelector(".m-embed").getAttribute("aria-busy"), "true");
  f.dispatchEvent(new Event("load"));
  await tick();
  assert.deepEqual(seen, ["frame", "load"]);
  assert.ok(el.querySelector(".m-embed").classList.contains("is-playing"));
  assert.equal(el.querySelector(".m-embed-poster"), null, "the poster is gone after the swap");
  dispose();
});

test("SafeEmbed: a CSP violation for the frame swaps it for a Watch-on link; fallback=link opens a new tab", () => {
  const { el, dispose } = mount({ url: "https://vimeo.com/1084537", title: "Big Buck Bunny", motion: false });
  el.querySelector(".m-embed-play").dispatchEvent(new Event("click", { bubbles: true }));
  const ev = new Event("securitypolicyviolation");
  Object.assign(ev, { effectiveDirective: "frame-src", blockedURI: "https://player.vimeo.com" });
  document.dispatchEvent(ev);
  assert.equal(el.querySelector("iframe"), null);
  const link = el.querySelector(".m-embed-blocked a");
  assert.equal(link.getAttribute("href"), "https://vimeo.com/1084537");
  assert.equal(link.getAttribute("target"), "_blank");
  assert.match(link.textContent, /Watch on Vimeo/);
  dispose();

  const opened = [];
  globalThis.open = (u, t, f) => { opened.push([u, t, f]); return null; };
  const m = mount({ url: `https://www.youtube.com/watch?v=${YT}&t=10`, fallback: "link", motion: false });
  m.el.querySelector(".m-embed-open").dispatchEvent(new Event("click", { bubbles: true }));
  assert.deepEqual(opened, [[`https://www.youtube.com/watch?v=${YT}&t=10s`, "_blank", "noopener,noreferrer"]]);
  assert.equal(m.el.querySelector("iframe"), null);
  m.dispose();
});

test("SafeEmbed: consent=remember stores the choice; then the notice goes and the provider thumbnail may load", async () => {
  consent.withdraw();
  const { el, dispose } = mount({ url: `https://youtu.be/${YT}`, consent: "remember", thumbnail: "provider", motion: false });
  assert.equal(el.querySelector("img"), null, "no thumbnail before consent");
  const box = el.querySelector(".m-embed-remember input");
  box.checked = true;
  box.dispatchEvent(new Event("change", { bubbles: true }));
  el.querySelector(".m-embed-play").dispatchEvent(new Event("click", { bubbles: true }));
  assert.equal(consent.has("thirdParty"), true);
  dispose();
  const again = mount({ url: `https://youtu.be/${YT}`, consent: "remember", thumbnail: "provider", motion: false });
  assert.equal(again.el.querySelector(".m-embed-notice"), null);
  assert.equal(again.el.querySelector("img").getAttribute("src"), `https://i.ytimg.com/vi/${YT}/hqdefault.jpg`);
  again.dispose();
  consent.withdraw();
});

test("SafeEmbed: a link that is not a video says so; shorts are 9:16; own labels, poster=false and notice=false", () => {
  const bad = mount({ url: "https://example.com/video" });
  assert.match(bad.el.querySelector(".m-embed-msg").textContent, /not a video/);
  bad.dispose();
  const s = mount({ url: `https://www.youtube.com/shorts/${YT}`, poster: false, notice: false, labels: { play: (ti, p) => `${p}: ${ti}` }, title: "Clip" });
  const root = s.el.querySelector(".m-embed");
  assert.ok(root.classList.contains("m-embed-short"));
  assert.equal(root.style.getPropertyValue("--m-embed-ratio"), String(9 / 16));
  assert.ok(s.el.querySelector(".m-embed-plain"));
  assert.equal(s.el.querySelector(".m-embed-notice"), null);
  assert.equal(s.el.querySelector(".m-embed-play").getAttribute("aria-label"), "YouTube: Clip");
  s.dispose();
});
