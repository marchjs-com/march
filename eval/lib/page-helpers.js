// The checker's helpers, run INSIDE the page (stringified: no imports, no closures). Framework-neutral on purpose:
// elements are found the way a person or a screen reader finds them (role + accessible name, a label, visible text),
// plus data-testid where a task names one; input goes through real DOM events (the native value setter, so React,
// Vue, Svelte and March all see it). Every expectation waits (t.until): frameworks update asynchronously.
export function installHelpers() {
  const norm = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
  const low = (s) => norm(s).toLowerCase();
  const textOf = (el) => norm(el?.textContent);
  const byId = (id) => (id ? document.getElementById(id) : null);
  const ROLE = {
    button: "button, [role=button], input[type=button], input[type=submit], input[type=reset]",
    link: "a[href], [role=link]",
    field: "input:not([type=button]):not([type=submit]):not([type=reset]):not([type=checkbox]):not([type=radio]):not([type=hidden]), textarea, select, [role=textbox], [role=combobox], [role=spinbutton], [contenteditable=true]",
    checkbox: "input[type=checkbox], [role=checkbox], [role=switch]",
    radio: "input[type=radio], [role=radio]",
    tab: "[role=tab]",
    tabpanel: "[role=tabpanel]",
    menuitem: "[role=menuitem], [role=menuitemradio], [role=menuitemcheckbox]",
    option: "[role=option]",
    dialog: "dialog, [role=dialog], [role=alertdialog]",
    heading: "h1, h2, h3, h4, h5, h6, [role=heading]",
    listitem: "li, [role=listitem]",
    row: "tr, [role=row]",
  };
  /** The accessible name, close enough to the spec for a checker: aria-labelledby, aria-label, a label, the text. */
  function nameOf(el) {
    if (!el) return "";
    const lb = el.getAttribute("aria-labelledby");
    if (lb) return norm(lb.split(/\s+/).map((i) => byId(i)?.textContent ?? "").join(" "));
    const al = el.getAttribute("aria-label");
    if (al && norm(al)) return norm(al);
    if (el.labels?.length) return norm([...el.labels].map((l) => l.textContent).join(" "));
    const wrap = el.closest("label");
    if (wrap && el.matches("input, textarea, select")) return norm(wrap.textContent);
    if (el.matches("input[type=button], input[type=submit], input[type=reset]")) return norm(el.value);
    if (el.matches("input, textarea, select")) return norm(el.getAttribute("placeholder") ?? el.getAttribute("title") ?? "");
    return textOf(el) || norm(el.getAttribute("title") ?? "");
  }
  const visible = (el) => {
    if (!el || !el.isConnected || el.closest("[hidden]") || el.closest("[inert]")) return false;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === "none" || cs.visibility === "hidden" || cs.contentVisibility === "hidden") return false;
    }
    return el.getClientRects().length > 0;
  };
  /** Visible elements of a role whose name matches: exact (case-insensitive) first, else the ones containing it. */
  function find(role, name, { all = false, hidden = false } = {}) {
    const els = [...document.querySelectorAll(ROLE[role] ?? role)].filter((e) => hidden || visible(e));
    if (name == null) return all ? els : els[0] ?? null;
    const match = name instanceof RegExp ? (e) => name.test(nameOf(e)) : (e) => low(nameOf(e)) === low(name);
    let hit = els.filter(match);
    if (!hit.length && !(name instanceof RegExp)) hit = els.filter((e) => low(nameOf(e)).includes(low(name)));
    return all ? hit : hit[0] ?? null;
  }
  const setValue = (el, v) => {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, v);
  };
  const fire = (el, type, init = {}) => el.dispatchEvent(new Event(type, { bubbles: true, cancelable: true, ...init }));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fail = (msg) => { throw new Error(msg); };
  const show = (v) => (typeof v === "string" ? JSON.stringify(v) : String(v));

  const t = {
    sleep, norm, nameOf, visible,
    app: () => document.getElementById("app"),
    /** All visible text of the page body. */
    text: (el = document.body) => textOf(el),
    q: (sel) => document.querySelector(sel),
    qa: (sel) => [...document.querySelectorAll(sel)],
    testid: (id) => document.querySelector(`[data-testid="${id}"]`),
    testText: (id) => textOf(document.querySelector(`[data-testid="${id}"]`)),
    button: (name, o) => find("button", name, o),
    link: (name, o) => find("link", name, o),
    field: (name, o) => find("field", name, o),
    checkbox: (name, o) => find("checkbox", name, o),
    radio: (name, o) => find("radio", name, o),
    role: (role, name, o) => find(role, name, o),
    all: (role, name) => find(role, name, { all: true }),
    /** A visible element whose own text is exactly `s` (or contains it); innermost first. */
    byText(s, { exact = false } = {}) {
      // innerText: text inside a hidden descendant (a closed panel) is not seen
      const els = [...document.body.querySelectorAll("*")].filter((e) => visible(e) && (exact ? low(e.innerText) === low(s) : low(e.innerText).includes(low(s))));
      return els.find((e) => ![...e.children].some((c) => els.includes(c))) ?? null;
    },
    sees: (s) => visible(t.byText(s)),
    checked: (el) => (el.matches("input") ? el.checked : el.getAttribute("aria-checked") === "true"),
    pressed: (el) => el.getAttribute("aria-pressed") === "true",
    disabled: (el) => !!el && (el.disabled === true || el.getAttribute("aria-disabled") === "true"),
    focused: () => document.activeElement,

    click(el, what = "element") {
      if (!el) fail(`nothing to click: ${what} not found`);
      el.scrollIntoView?.({ block: "nearest" });
      for (const type of ["pointerdown", "mousedown"]) el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window }));
      if (el.focus && !el.matches(":disabled")) el.focus();
      for (const type of ["pointerup", "mouseup"]) el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window }));
      el.click();
    },
    dblclick(el) { t.click(el); el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true, view: window })); },
    /** Replaces the value (or appends with { append: true }), one input event per character like typing. */
    type(el, text, { append = false, what = "field" } = {}) {
      if (!el) fail(`cannot type: ${what} not found`);
      el.focus();
      let v = append ? el.value : "";
      if (!append) { setValue(el, ""); fire(el, "input"); }
      for (const ch of String(text)) {
        el.dispatchEvent(new KeyboardEvent("keydown", { key: ch, bubbles: true, cancelable: true }));
        v += ch; setValue(el, v); fire(el, "input", { composed: true });
        el.dispatchEvent(new KeyboardEvent("keyup", { key: ch, bubbles: true }));
      }
      fire(el, "change");
    },
    select(el, value, what = "select") {
      if (!el) fail(`cannot choose: ${what} not found`);
      const opt = [...(el.options ?? [])].find((o) => o.value === value || low(o.textContent) === low(value));
      if (el.options && !opt) fail(`${what} has no option ${show(value)} (has ${[...el.options].map((o) => show(norm(o.textContent))).join(", ")})`);
      el.focus();
      setValue(el, opt ? opt.value : value);
      fire(el, "input"); fire(el, "change");
    },
    blur(el) { el.blur(); el.dispatchEvent(new FocusEvent("focusout", { bubbles: true })); },
    /** keydown + keyup on the element (default: the focused one). Enter in a form field submits the form like a browser. */
    key(key, el = document.activeElement ?? document.body) {
      const down = new KeyboardEvent("keydown", { key, code: key.length === 1 ? `Key${key.toUpperCase()}` : key, bubbles: true, cancelable: true });
      const go = el.dispatchEvent(down);
      el.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true, cancelable: true }));
      if (key === "Enter" && go && el.form && el.matches("input")) el.form.requestSubmit();
      if (key === "Enter" && go && el.matches("button, [role=button], a[href]")) el.click();
    },
    /** Waits until fn() is truthy (returns it), else fails with msg and what fn last saw. */
    async until(fn, msg, ms = 2500) {
      const end = performance.now() + ms;
      let last, err;
      for (;;) {
        try { last = fn(); err = null; if (last) return last; } catch (e) { err = e; }
        if (performance.now() > end) fail(`${msg}${err ? ` (${err.message})` : ""}`);
        await sleep(25);
      }
    },
    /** Waits until fn() equals want. */
    async equal(fn, want, msg, ms) {
      let got;
      try { return await t.until(() => { got = fn(); return got === want; }, msg, ms); } catch { fail(`${msg}: expected ${show(want)}, got ${show(got)}`); }
    },
    /** Waits until fn() stays falsy-ish: passes when cond becomes true. */
    async gone(fn, msg, ms) { return t.until(() => { const el = fn(); return !el || !visible(el); }, msg, ms); },
    ok(cond, msg) { if (!cond) fail(msg); },

    // ── network mock (installed before the app starts) ─────────────────────────────
    calls: [],
    /** routes: { "GET /api/x": body | { status, body, delay } | (req) => that | { seq: [first, second, …] } (one per call, the last repeats) } */
    mock(routes) {
      const seen = {};
      window.fetch = async (input, init = {}) => {
        const url = new URL(typeof input === "string" ? input : input.url, location.href);
        const method = (init.method ?? input.method ?? "GET").toUpperCase();
        let body = init.body ?? null;
        try { body = typeof body === "string" ? JSON.parse(body) : body; } catch { /* text */ }
        const req = { method, path: url.pathname, query: Object.fromEntries(url.searchParams), body, url: url.pathname + url.search };
        t.calls.push(req);
        const key = `${method} ${url.pathname}`;
        let r = routes[key];
        if (r === undefined) return new Response(JSON.stringify({ error: "not found" }), { status: 404, headers: { "content-type": "application/json" } });
        if (r && typeof r === "object" && Array.isArray(r.seq)) { const i = seen[key] = (seen[key] ?? -1) + 1; r = r.seq[Math.min(i, r.seq.length - 1)]; }
        if (typeof r === "function") r = r(req);
        const spec = r && typeof r === "object" && "status" in r ? r : { status: 200, body: r };
        if (spec.delay) await sleep(spec.delay);
        if (init.signal?.aborted) throw new DOMException("aborted", "AbortError");
        return new Response(spec.body === undefined ? null : JSON.stringify(spec.body), { status: spec.status, headers: { "content-type": "application/json" } });
      };
    },
  };
  window.__t = t;
  return t;
}
