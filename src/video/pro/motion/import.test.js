import { test } from "node:test";
import assert from "node:assert/strict";
const L = await import("./lottie.ts");
const S = await import("./svg.ts");

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);
const nearAll = (a, b, eps = 1e-6) => { assert.equal(a.length, b.length, `${a} vs ${b}`); a.forEach((x, i) => near(x, b[i], eps)); };
const st = (k) => ({ a: 0, k });

const lottie = () => ({
  v: "5.7.4", fr: 30, ip: 0, op: 60, w: 512, h: 512, nm: "Test",
  assets: [
    { id: "img", w: 10, h: 10, u: "", p: "data:image/png;base64,iVBORw0KGgo=", e: 1 },
    { id: "ext", w: 1, h: 1, u: "images/", p: "a.png", e: 0 },
    { id: "pc", nm: "Pre", layers: [{ ty: 3, ind: 1, nm: "inner null", ip: 0, op: 60, st: 0, ks: {} }] },
  ],
  layers: [
    {
      ty: 4, ind: 2, nm: "Shape", parent: 1, ip: 0, op: 60, st: 0,
      ks: {
        o: st(50), a: st([0, 0, 0]), s: st([50, 200, 100]),
        r: { a: 1, k: [{ t: 0, s: [0], o: { x: [0.25], y: [0.5] }, i: { x: [0.75], y: [0.5] } }, { t: 30, s: [90] }] },
        p: { a: 1, k: [
          { t: 0, s: [0, 0, 0], o: { x: 0.5, y: 0 }, i: { x: 0.5, y: 1 }, to: [10, 0, 0], ti: [-10, 0, 0] },
          { t: 30, s: [100, 0, 0], h: 1 },
          { t: 45, s: [100, 50, 0] },
        ] },
      },
      shapes: [{ ty: "gr", nm: "G", it: [
        { ty: "rc", nm: "R", p: st([0, 0]), s: st([100, 50]), r: st(4) },
        { ty: "sh", nm: "P", ks: st({ i: [[0, 0], [0, 0], [0, 0]], o: [[0, 0], [0, 0], [0, 0]], v: [[0, 0], [10, 0], [10, 10]], c: true }) },
        { ty: "fl", nm: "F", c: st([1, 0, 0, 1]), o: st(100), r: 1 },
        { ty: "st", nm: "S", c: st([0, 0, 1, 1]), o: st(50), w: st(3), lc: 2, lj: 1, ml: 4, d: [{ n: "d", v: st(4) }, { n: "g", v: st(2) }] },
        { ty: "gf", nm: "GF", o: st(100), r: 2, t: 1, s: st([0, 0]), e: st([100, 0]), g: { p: 2, k: st([0, 1, 0, 0, 1, 0, 0, 1]) } },
        { ty: "tm", nm: "T", s: st(0), e: st(50), o: st(0), m: 1 },
        { ty: "rp", nm: "Rep", c: st(3), o: st(0), m: 1, tr: { p: st([10, 0]), a: st([0, 0]), s: st([100, 100]), r: st(0), so: st(100), eo: st(20) } },
        { ty: "zz", nm: "Zig" },
        { ty: "tr", nm: "Transform", p: st([5, 5]), a: st([0, 0]), s: st([100, 100]), r: st(0), o: st(100), sk: st(0), sa: st(0) },
      ] }],
    },
    { ty: 3, ind: 1, nm: "Parent", ip: 0, op: 60, st: 0, ks: { p: st([256, 256, 0]) } },
    { ty: 0, ind: 3, nm: "Precomp", refId: "pc", w: 100, h: 100, ip: 0, op: 60, st: 10, ks: {} },
    { ty: 2, ind: 4, nm: "Img", refId: "img", ip: 0, op: 60, st: 0, ks: {} },
    {
      ty: 1, ind: 5, nm: "Solid", sc: "#ff8000", sw: 512, sh: 512, ip: 0, op: 60, st: 0, ks: {}, bm: 1,
      masksProperties: [{ mode: "s", inv: true, o: st(100), pt: st({ i: [[0, 0], [0, 0]], o: [[0, 0], [0, 0]], v: [[0, 0], [5, 5]], c: false }) }],
    },
    { ty: 5, ind: 6, nm: "Title", ip: 0, op: 60, st: 0, ks: {}, t: { d: { k: [{ s: { t: "Hi\rthere", s: 48, f: "Inter", fc: [1, 1, 1], j: 2, tr: 0, lh: 57 }, t: 0 }] } } },
    { ty: 99, ind: 7, nm: "Alien" },
  ],
  markers: [{ tm: 15, cm: "beat", dr: 0 }],
});

test("lottie: comp, layers, parenting, transform units and bezier keys", () => {
  const r = L.importLottie(JSON.stringify(lottie()));
  assert.ok(r.ok, r.error);
  const { comp } = r;
  assert.deepEqual([comp.width, comp.height, comp.fps, comp.duration], [512, 512, 30, 2]);
  assert.deepEqual(comp.markers, [{ t: 0.5, name: "beat" }]);
  assert.deepEqual(comp.layers.map((l) => l.kind), ["shape", "null", "comp", "image", "solid", "text"]);
  const shape = comp.layers[0];
  assert.equal(shape.id, "L2");
  assert.equal(shape.parent, "L1");
  assert.deepEqual([shape.in, shape.out, shape.startOffset], [0, 2, 0]);
  assert.deepEqual(shape.opacity, { value: 0.5 });
  assert.deepEqual(shape.transform.scale, { value: [0.5, 2, 1] });
  // rotation: bezier o/i → [influence, speed]; Δv = 90° over 1 s
  const rot = shape.transform.rotation.keys;
  assert.deepEqual(rot.map((k) => [k.t, k.v]), [[0, 0], [1, 90]]);
  nearAll(rot[0].ease.out, [0.25, 180]);
  nearAll(rot[1].ease.in, [0.25, 180]);
  // position: spatial tangents, hold
  const pos = shape.transform.position.keys;
  assert.deepEqual(pos.map((k) => k.t), [0, 1, 1.5]);
  assert.deepEqual(pos[0].spatial, { in: [0, 0, 0], out: [10, 0, 0] });
  assert.deepEqual(pos[1].spatial.in, [-10, 0, 0]);
  assert.equal(pos[1].hold, true);
  assert.equal(pos[1].ease?.out, undefined, "no ease out of a hold key");
  nearAll(pos[0].ease.out, [0.5, 0]);
  assert.ok(r.warnings.some((w) => /layer type 99/.test(w)));
  assert.ok(r.warnings.some((w) => /"zz" is not supported/.test(w)));
});

test("lottie: shapes, paths, precomp, image, solid, mask, text", () => {
  const r = L.importLottie(lottie());
  assert.ok(r.ok);
  const [g] = r.comp.layers[0].shapes;
  assert.equal(g.kind, "group");
  assert.deepEqual(g.items.map((x) => x.kind), ["rect", "path", "fill", "stroke", "fill", "trim", "repeater", "transform"]);
  const [rect, path, fill, stroke, gfill, trim, rep, tr] = g.items;
  assert.deepEqual([rect.size.value, rect.roundness.value], [[100, 50], 4]);
  assert.deepEqual(path.path.value, [
    ["M", 0, 0], ["C", 0, 0, 10, 0, 10, 0], ["C", 10, 0, 10, 10, 10, 10], ["C", 10, 10, 0, 0, 0, 0], ["Z"],
  ]);
  assert.deepEqual([fill.color.value, fill.opacity.value, fill.rule], [[1, 0, 0, 1], 1, "nonzero"]);
  assert.deepEqual([stroke.opacity.value, stroke.width.value, stroke.cap, stroke.join], [0.5, 3, "round", "miter"]);
  assert.deepEqual(stroke.dashes.map((d) => [d.kind, d.value.value]), [["dash", 4], ["gap", 2]]);
  assert.equal(gfill.gradient.type, "linear");
  assert.equal(gfill.gradient.count, 2);
  assert.deepEqual(gfill.color.value, [1, 0, 0, 1], "first stop as the plain color");
  assert.equal(gfill.rule, "evenodd");
  assert.deepEqual([trim.start.value, trim.end.value, trim.mode], [0, 0.5, "simultaneous"]);
  assert.deepEqual([rep.copies.value, rep.transform.position.value, rep.transform.endOpacity.value], [3, [10, 0], 0.2]);
  assert.deepEqual([tr.position.value, tr.scale.value, tr.opacity.value, tr.skew.value], [[5, 5], [1, 1], 1, 0]);

  const pre = r.comp.layers[2];
  assert.deepEqual(pre.source, { comp: "pc" });
  near(pre.startOffset, 1 / 3);
  assert.equal(r.comps.length, 1);
  assert.deepEqual([r.comps[0].id, r.comps[0].width, r.comps[0].layers[0].kind], ["pc", 100, "null"]);
  assert.deepEqual(r.comp.layers[3].source, { asset: "img" });
  assert.deepEqual(r.assets, [{ id: "img", kind: "image", width: 10, height: 10, src: "data:image/png;base64,iVBORw0KGgo=" }]);
  const solid = r.comp.layers[4];
  nearAll(solid.source.color, [1, 128 / 255, 0, 1]);
  assert.equal(solid.blend, "multiply");
  assert.equal(solid.masks[0].mode, "subtract");
  assert.equal(solid.masks[0].inverted, true);
  assert.deepEqual(solid.masks[0].path.value, [["M", 0, 0], ["C", 0, 0, 5, 5, 5, 5]]);
  const t = r.comp.layers[5].text;
  assert.deepEqual([t.text, t.font, t.size, t.justify, t.fill], ["Hi\nthere", "Inter", 48, "center", [1, 1, 1, 1]]);
});

test("lottie: old s/e keys, split position, expressions kept as text", () => {
  const j = lottie();
  j.layers = [{
    ty: 3, ind: 1, nm: "N", ip: 0, op: 60, st: 0,
    ks: {
      o: { a: 1, k: [{ t: 0, s: [0], e: [100], o: { x: [0.5], y: [0.5] }, i: { x: [0.5], y: [0.5] } }, { t: 30 }] },
      p: { s: true, x: { a: 1, k: [{ t: 0, s: [0] }, { t: 30, s: [30] }] }, y: st(7) },
      r: { a: 0, k: 0, x: "time * 10" },
    },
  }];
  const r = L.importLottie(j);
  assert.ok(r.ok);
  const l = r.comp.layers[0];
  assert.deepEqual(l.opacity.keys.map((k) => [k.t, k.v]), [[0, 0], [1, 1]]);
  nearAll(l.opacity.keys[0].ease.out, [0.5, 1]);
  assert.deepEqual(l.transform.position.keys.map((k) => [k.t, k.v]), [[0, [0, 7]], [1, [30, 7]]]);
  assert.equal(l.transform.rotation.expr, "time * 10");
  assert.ok(r.warnings.some((w) => /expression/.test(w)));
});

test("lottie: malicious and broken inputs are rejected safely", () => {
  assert.equal(L.importLottie("not json").ok, false);
  assert.equal(L.importLottie(42).ok, false);
  assert.equal(L.importLottie({ layers: [] }).ok, false, "no frame rate");
  assert.match(L.importLottie(JSON.stringify(lottie()), { maxBytes: 100 }).error, /larger/);
  // prototype pollution attempts
  const evil = `{"__proto__":{"polluted":1},"v":"5.7","fr":30,"w":10,"h":10,"op":30,"assets":[{"id":"__proto__","layers":[]},{"id":"constructor","p":"x"}],"layers":[{"ty":0,"refId":"__proto__","ks":{"__proto__":{"polluted":2}}},{"ty":0,"refId":"constructor"}]}`;
  const r = L.importLottie(evil);
  assert.ok(r.ok);
  assert.equal({}.polluted, undefined);
  assert.equal(Object.prototype.polluted, undefined);
  // precomp that contains itself
  const cyc = lottie();
  cyc.assets = [{ id: "a", layers: [{ ty: 0, refId: "b", ks: {} }] }, { id: "b", layers: [{ ty: 0, refId: "a", ks: {} }] }];
  cyc.layers = [{ ty: 0, refId: "a", ks: {} }];
  assert.match(L.importLottie(cyc).error, /contains itself/);
  // deep shape groups
  let it = [{ ty: "rc" }];
  for (let i = 0; i < 40; i++) it = [{ ty: "gr", it }];
  const deep = lottie();
  deep.layers = [{ ty: 4, ks: {}, shapes: it }];
  assert.match(L.importLottie(deep).error, /nested too deeply/);
  // parent cycle is broken, not followed forever
  const pc = lottie();
  pc.layers = [{ ty: 3, ind: 1, parent: 2, ks: {} }, { ty: 3, ind: 2, parent: 1, ks: {} }, { ty: 3, ind: 3, parent: 9, ks: {} }];
  const rp = L.importLottie(pc);
  assert.ok(rp.ok);
  assert.ok(rp.comp.layers.some((l) => l.parent === undefined));
  assert.equal(rp.comp.layers[2].parent, undefined, "missing parent dropped");
  // external and odd images are references only / dropped
  const im = lottie();
  im.assets = [{ id: "x", p: "https://evil.example/a.png", u: "" }, { id: "y", p: "data:text/html;base64,PHNjcmlwdD4=" }];
  im.layers = [{ ty: 2, refId: "x", ks: {} }, { ty: 2, refId: "y", ks: {} }];
  const ri = L.importLottie(im);
  assert.ok(ri.ok);
  assert.deepEqual(ri.assets.map((a) => [a.id, a.src, a.ref]), [["x", undefined, "https://evil.example/a.png"], ["y", undefined, undefined]]);
  // garbage values fall back to defaults
  const bad = lottie();
  bad.layers = [{ ty: 4, ks: { o: { a: 1, k: [{ t: "x" }, 5, null] }, p: { k: "zzz" } }, shapes: [null, 3, { ty: "sh", ks: { k: { v: "no" } } }] }];
  const rb = L.importLottie(bad);
  assert.ok(rb.ok);
  assert.deepEqual(rb.comp.layers[0].opacity, { value: 1 });
});

test("lottie: bezierEase", () => {
  const e = L.bezierEase(1 / 3, 1 / 3, 2 / 3, 2 / 3, 100, 2);
  nearAll(e.out, [1 / 3, 50]);
  nearAll(e.in, [1 / 3, 50]);
});

const svgDoc = `<?xml version="1.0"?>
<!-- comment -->
<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" viewBox="0 0 100 50">
  <script>alert(1)</script>
  <g id="grp" transform="translate(10 20) rotate(90)" opacity="0.5" fill="#00f" onclick="evil()">
    <path id="arc" d="M0 0 A50 50 0 0 1 100 0" stroke="red" stroke-width="2"/>
    <rect x="10" y="10" width="20" height="10" rx="2">
      <animate attributeName="x" values="10;30" dur="2s" begin="1s" fill="freeze"/>
    </rect>
  </g>
  <circle id="dot" cx="5" cy="5" r="5" style="fill: rgb(255, 0, 0); fill-opacity: .5">
    <animateTransform attributeName="transform" type="rotate" values="0 5 5;360 5 5" dur="4s"
      repeatCount="indefinite" calcMode="spline" keyTimes="0;1" keySplines="0.42 0 0.58 1"/>
  </circle>
  <foreignObject><div xmlns="http://www.w3.org/1999/xhtml">x</div></foreignObject>
  <image href="http://evil.example/x.png" width="10" height="10"/>
  <a href="javascript:alert(2)"><rect width="1" height="1"/></a>
</svg>`;

test("svg: viewBox, groups, transforms, arc path, styles, SMIL keys", () => {
  const r = S.importSvg(svgDoc);
  assert.ok(r.ok, r.error);
  const { comp } = r;
  assert.deepEqual([comp.width, comp.height, comp.duration], [200, 100, 4]);
  assert.deepEqual(comp.layers.map((l) => l.name), ["a", "dot", "grp"], "top-most first");
  for (const l of comp.layers) assert.deepEqual([l.transform.scale.value, l.transform.position.value], [[2, 2], [0, 0]]);
  // group: transform decomposed, children reversed (rect above arc), inherited fill
  const grp = comp.layers[2].shapes[0];
  const gt = grp.items[grp.items.length - 1];
  assert.equal(gt.kind, "transform");
  nearAll(gt.position.value, [10, 20]);
  near(gt.rotation.value, 90);
  nearAll(gt.scale.value, [1, 1]);
  assert.equal(gt.opacity.value, 0.5);
  const [rectG, arcG] = grp.items;
  assert.deepEqual([rectG.name, arcG.name], ["rect", "arc"]);
  const [arc, stroke, fill] = arcG.items;
  assert.deepEqual([stroke.kind, fill.kind], ["stroke", "fill"], "stroke above fill");
  assert.deepEqual([stroke.color.value, stroke.width.value], [[1, 0, 0, 1], 2]);
  assert.deepEqual(fill.color.value, [0, 0, 1, 1]);
  const cmds = arc.path.value;
  assert.deepEqual(cmds.map((c) => c[0]), ["M", "C", "C"]);
  nearAll(cmds[1].slice(5), [50, -50]);
  nearAll(cmds[2].slice(5), [100, 0]);
  const k = (4 / 3) * Math.tan(Math.PI / 8) * 50; // quarter-circle handle length
  nearAll(cmds[1].slice(1, 3), [0, -k]);
  // rect: x animation → position keys (center), base value until begin
  const rect = rectG.items[0];
  assert.equal(rect.kind, "rect");
  assert.deepEqual(rect.size.value, [20, 10]);
  assert.equal(rect.roundness.value, 2);
  assert.deepEqual(rect.position.keys.map((x) => [x.t, x.v]), [[0, [20, 15]], [1, [20, 15]], [3, [40, 15]]]);
  assert.equal(rect.position.keys[0].hold, true);
  // circle: rotate around its center, spline ease, infinite loop
  const dot = comp.layers[1].shapes[0];
  const anim = dot.items[0];
  assert.equal(anim.name, "animateTransform");
  const [ell, dfill, at] = anim.items;
  assert.deepEqual([ell.kind, ell.position.value, ell.size.value], ["ellipse", [5, 5], [10, 10]]);
  assert.deepEqual([dfill.color.value, dfill.opacity.value], [[1, 0, 0, 1], 0.5]);
  assert.deepEqual(at.rotation.keys.map((x) => [x.t, x.v]), [[0, 0], [4, 360]]);
  assert.equal(at.rotation.expr, 'loopOut("cycle")');
  nearAll(at.rotation.keys[0].ease.out, [0.42, 0]);
  nearAll(at.rotation.keys[1].ease.in, [0.42, 0]);
  assert.deepEqual([at.anchor.value, at.position.value], [[5, 5], [5, 5]]);
  // nothing unsafe survives
  const json = JSON.stringify(r);
  for (const bad of ["alert", "evil()", "javascript", "x.png", "xhtml"]) assert.ok(!json.includes(bad), bad);
  assert.ok(r.warnings.some((w) => /<script> removed/.test(w)));
  assert.ok(r.warnings.some((w) => /<foreignObject> removed/.test(w)));
});

test("svg: path grammar, transforms, colors, clock values, fill=remove, set", () => {
  const p = S.parsePathData("m10 10 h5 v5 z l1-2 M0 0a5 5 0 1010 0 Q 5 5 10 10 T 20 20 S 30 30 40 40 C1.5.5 2 2 3 3");
  assert.deepEqual(p.map((c) => c[0]).join(""), "MCCZMCMCCCCCC"); // the arc is a half circle → 2 cubics
  assert.deepEqual(p[1].slice(5), [15, 10]);
  assert.deepEqual(p[4], ["M", 10, 10], "a command after Z starts at the subpath start");
  assert.deepEqual(p[5].slice(5), [11, 8]);
  near(p[p.length - 1][1], 1.5);
  near(p[p.length - 1][2], 0.5);
  const warns = [];
  assert.equal(S.parsePathData("M0 0 L 10 10 L oops", (w) => warns.push(w)).length, 2);
  assert.equal(warns.length, 1);
  const m = S.parseTransform("translate(5,6) scale(2) skewX(45)");
  const d = S.decompose(m);
  nearAll(d.position, [5, 6]); nearAll(d.scale, [2, 2]); near(d.skew, 45); near(d.rotation, 0);
  assert.deepEqual(S.parseColor("#f00"), [1, 0, 0, 1]);
  assert.deepEqual(S.parseColor("rgba(0, 255, 0, 0.5)"), [0, 1, 0, 0.5]);
  assert.equal(S.parseColor("none"), null);
  nearAll(S.parseColor("hsl(240, 100%, 50%)"), [0, 0, 1, 1]);
  assert.equal(S.parseColor("url(javascript:x)"), undefined);
  assert.deepEqual([S.parseClock("2s"), S.parseClock("500ms"), S.parseClock("01:30"), S.parseClock("0:00:02.5"), S.parseClock("click")], [2, 0.5, 90, 2.5, null]);
  const r = S.importSvg(`<svg width="10" height="10"><rect width="4" height="4"><animate attributeName="opacity" from="0" to="1" dur="1s"/><set attributeName="fill" to="blue" begin="2s"/><animate attributeName="width" values="4;8" dur="1s" repeatCount="3" fill="freeze"/></rect></svg>`, { parser: "builtin" });
  assert.ok(r.ok, r.error);
  const g = r.comp.layers[0].shapes[0];
  const op = g.items[g.items.length - 1].opacity.keys;
  assert.deepEqual(op.map((x) => [x.t, x.v, !!x.hold]), [[0, 0, false], [1, 1, true], [1.001, 1, false]], "fill=remove returns to the base value");
  const fill = g.items[1];
  assert.deepEqual(fill.color.keys.map((x) => [x.t, x.v, !!x.hold]), [[0, [0, 0, 0, 1], true], [2, [0, 0, 1, 1], true]]);
  const rect = g.items[0];
  assert.deepEqual(rect.size.keys.map((x) => x.t), [0, 1, 1, 2, 2, 3], "repeatCount unrolled");
  assert.equal(r.comp.duration, 3);
});

test("svg: malicious and broken inputs are rejected safely", () => {
  const laughs = `<?xml version="1.0"?><!DOCTYPE lolz [<!ENTITY lol "lol"><!ENTITY lol2 "&lol;&lol;&lol;">]><svg>&lol2;</svg>`;
  assert.match(S.importSvg(laughs).error, /DTD/);
  assert.match(S.importSvg("<svg><g></svg>").error, /mismatched|unclosed/);
  assert.match(S.importSvg("<svg><g>").error, /unclosed/);
  assert.match(S.importSvg("<svg width=10></svg>").error, /not quoted/);
  assert.match(S.importSvg("<html></html>").error, /not <svg>/);
  assert.match(S.importSvg("<svg/><svg/>").error, /one root/);
  assert.match(S.importSvg(`<svg>${"<g>".repeat(100)}${"</g>".repeat(100)}</svg>`).error, /nested too deeply/);
  assert.match(S.importSvg("<svg>" + " ".repeat(200) + "</svg>", { maxBytes: 100 }).error, /larger/);
  assert.equal(S.importSvg(42).ok, false);
  assert.match(S.importSvg(`<svg>${"<rect/>".repeat(50_001)}</svg>`).error, /too many elements/);
  // only the five basic entities are decoded; others stay literal text
  const x = S.parseXml(`<svg id="a&amp;b&lt;&foo;&#65;"/>`);
  assert.equal(x.attrs.get("id"), "a&b<&foo;&#65;");
  // event attributes, external refs and scripts never reach the output
  const r = S.importSvg(`<svg width="10" height="10"><rect width="2" height="2" onload="steal()" fill="url(https://evil.example/#x)" style="fill:url(#nope);background:url(https://evil.example)"/><use href="https://evil.example/s.svg#a"/></svg>`);
  assert.ok(r.ok);
  const json = JSON.stringify(r.comp);
  assert.ok(!json.includes("evil") && !json.includes("steal"));
  assert.equal({}.polluted, undefined);
});
