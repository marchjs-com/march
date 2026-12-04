// Island mode (march/island): a March component inside a page another framework owns, with live props.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../src/testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, effect, onCleanup } = await import("../src/index.ts");
const { mountIsland, reactIsland } = await import("../src/island/index.ts");

const host = () => { const el = document.createElement("div"); document.body.appendChild(el); return el; };

test("mountIsland: live props, a prop given later, unmount disposes effects", () => {
  let runs = 0, cleaned = 0;
  function Greeting(props) {
    effect(() => { void props.name; runs++; });
    onCleanup(() => cleaned++);
    return h("p", null, () => `Hello, ${props.name}${props.mark ?? ""}`);
  }
  const el = host();
  const i = mountIsland(Greeting, el, { name: "Ada" });
  assert.equal(el.textContent, "Hello, Ada");
  i.update({ name: "Grace" });
  assert.equal(el.textContent, "Hello, Grace");
  assert.equal(runs, 2, "only what reads the prop re-runs");
  i.update({ mark: "!" });
  assert.equal(el.textContent, "Hello, Grace!", "a prop not given at mount is live too");
  i.unmount();
  assert.equal(el.textContent, "");
  assert.equal(cleaned, 1);
  i.update({ name: "x" });
  assert.equal(runs, 2, "nothing runs after unmount");
});

test("mountIsland: callbacks go to the host framework", () => {
  const seen = [];
  const Button = (props) => h("button", { onClick: () => props.onPick?.(props.value) }, "pick");
  const el = host();
  const i = mountIsland(Button, el, { value: 1, onPick: (v) => seen.push(v) });
  el.querySelector("button").click();
  i.update({ value: 2 });
  el.querySelector("button").click();
  assert.deepEqual(seen, [1, 2]);
  i.unmount();
});

// a tiny stand-in for React's client hooks (one component instance): enough to drive reactIsland like React does
function fakeReact() {
  const refs = [], effects = [];
  let i = 0, j = 0, el = null;
  const React = {
    createElement: (type, props) => { if (!el) { el = document.createElement(type); props.ref.current = el; } for (const [k, v] of Object.entries(props)) if (k.startsWith("data-")) el.setAttribute(k, v); return el; },
    useRef: (v) => (refs[i] ??= { current: v }, refs[i++]),
    useEffect: (fn, deps) => { const e = effects[j] ??= { deps: undefined, cleanup: null }; const k = j++; if (!deps || !e.deps) { e.deps = deps ?? null; e.run = fn; } else e.run = null; void k; },
  };
  const renderOnce = (Comp, props) => {
    i = 0; j = 0;
    const out = Comp(props);
    for (const e of effects) if (e.run) { e.cleanup?.(); e.cleanup = e.run() ?? null; e.run = null; }
    return out;
  };
  const unmountAll = () => { for (const e of effects) e.cleanup?.(); };
  return { React, renderOnce, unmountAll };
}

test("reactIsland: mounts once, passes props on every render, unmounts with React, ignores React children", () => {
  const { React, renderOnce, unmountAll } = fakeReact();
  let mounts = 0;
  const Count = (props) => { mounts++; return h("output", null, () => `${props.n} ${props.children === undefined ? "no-children" : "children"}`); };
  const Island = reactIsland(React, Count);
  const el = renderOnce(Island, { n: 1, children: "react child" });
  document.body.appendChild(el);
  assert.equal(el.getAttribute("data-march-island"), "");
  assert.equal(el.textContent, "1 no-children");
  renderOnce(Island, { n: 2 });
  assert.equal(el.textContent, "2 no-children");
  assert.equal(mounts, 1, "the March component runs once");
  unmountAll();
  assert.equal(el.textContent, "");
});

test("reactIsland: server rendering gives the empty host only (Next.js)", async () => {
  const React = await import("react");
  const { renderToString } = await import("react-dom/server");
  const Island = reactIsland(React, (props) => h("p", null, props.text));
  assert.equal(renderToString(React.createElement(Island, { text: "hi" })), '<div data-march-island=""></div>');
});
