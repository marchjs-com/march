#!/usr/bin/env node
// The API reference data, published with each version on cdn.marchjs.com (tools/cdn-data.mjs → data/api/), which the
// site's API page reads. Everything comes from the TypeScript sources through the compiler (signatures with types,
// parameters, JSDoc, class members, value types and contents), the Turkish summaries from docs/api.tr.json and the
// long-form docs from docs/api/<subpath>/<name>.md (English, `md`) and <name>.tr.md (Turkish, `mdTr`).
//   api/index.<lang>.json   the search index: every export (name, kind, summary), one file per language
//   api/docs-<n>.json       full docs of a group of subpaths (fetched when one is opened)
//   node tools/api-docs.js [folder]   write them into <folder>/api (without a folder: only the summary)
// test/api-docs.test.js holds the doc rules (member summaries, prop texts, long-form docs).
import ts from "typescript";
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { join, resolve, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { packageApis, packageEntries } from "./api-coverage.js";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const OUT = "api";
export const DOCS = "docs/api";
/** Subpaths still being written: their class members are not held to the member-summary rule yet. */
export const PENDING = new Set([
  "march/base", "march/icons", "march/icons/packs", "march/landing", "march/motion",
  "march/router", "march/seo/hydrate", "march/ui", "march/led",
  "march/app-ui",
  "march/db", "march/fs", "march/vault", "march/ai", "march/git", "march/editors", "march/editors/form", "march/editors/types",
  // large components outside their category barrel (march/components/<category>/<name>)
  "march/components/composite/source-control", "march/components/composite/theme-editor", "march/components/data/data-grid",
  "march/components/data/gantt", "march/components/data/scheduler", "march/components/data/tree-view",
  // the photo editor's document core, transforms, PSD and the editor (classes with many members)
  "march/image/doc", "march/image/doc/transform", "march/image/psd", "march/photo-editor", "march/components/photo/photo-editor",
  // the media library family (library, storage, uploads, offline, embeds, share outputs, media tools): its pages come next
  "march/library", "march/media-lib", "march/media-lib/storage", "march/media-lib/embed", "march/media-lib/share",
  "march/media-tools/codecs", "march/media-tools/compress", "march/media-tools/quality", "march/media-tools/flash", "march/media-tools/stats",
  "march/managers/upload", "march/managers/offline", "march/managers/offline/sw", "march/managers/offline/simulate",
  // the office family (spreadsheet, block notes, diff and merge) and its engines (sheet, diff, the collaboration core): its pages come next
  "march/sheet", "march/diff", "march/collab", "march/office",
  "march/components/office/spreadsheet", "march/components/office/diff-viewer", "march/components/office/merge-resolver", "march/components/office/block-notes",
  // the app family (app states, the AI assistant's chat, prompts and approvals, the accessibility panel, unit pickers): its pages come next
  "march/app",
]);
/** Subpaths whose long-form docs (docs/api/<slug>/<name>.md + .tr.md) are still being written; the test fails for a
 *  missing doc of any other subpath, and when a listed subpath is already complete. A new subpath gets its docs with its
 *  code (list it here only while they are being written). */
export const MD_PENDING = new Set([
  // the form-editor modules: their pages come next
  "march/editors", "march/editors/form", "march/editors/types",
  // the page designer: its pages come next
  "march/designer", "march/designer/core",
  // the player family's engine, captions and audio manager: their pages come next
  "march/av", "march/av/palette", "march/av/pitch", "march/av/playback", "march/av/podcast", "march/av/sync", "march/captions", "march/captions/ass", "march/captions/cue-sheet", "march/captions/lrc", "march/captions/lyrics-json", "march/captions/microdvd", "march/captions/playlist", "march/captions/sami", "march/captions/sbv", "march/captions/scc", "march/captions/srt", "march/captions/tags", "march/captions/ttml", "march/captions/vtt", "march/captions/whisper", "march/managers/audio",
  // the photo family and its image engine: their pages come next
  "march/photo", "march/image", "march/image/looks", "march/image/samples", "march/image/ops",
  // the photo editor: its document core, transforms, PSD and the editor component: their pages come next
  "march/image/doc", "march/image/doc/transform", "march/image/psd", "march/photo-editor", "march/components/photo/photo-editor",
  // the studio family (effect chains, filter panels) and its engines: video filters, audio effects, media out: their pages come next
  "march/studio", "march/vfx", "march/vfx/analysis", "march/vfx/demo", "march/vfx/stabilize", "march/vfx/time", "march/vfx/visualizer",
  "march/afx", "march/afx/ab", "march/afx/demo", "march/afx/presets", "march/afx/stretch", "march/media-out",
  // the studio engine (project model, edit ops, mixing graph, frame compositor, timeline maths, music tools): pages next
  "march/studio/core", "march/studio/audio", "march/studio/render", "march/studio/view", "march/studio/clock", "march/studio/synth", "march/studio/sounds", "march/studio/ui-sounds", "march/studio/vfx",
  // the video family (streaming players and browse screens): its pages come next
  "march/video", "march/components/video/video-360",
  // professional video editing (the pro editor and its parts, each its own entry): its pages come next
  "march/components/video/pro-video-editor", "march/components/video/media-bins", "march/components/video/video-monitor",
  "march/components/video/trim-monitor", "march/components/video/time-remap-editor",
  // the capture family (camera, screen recording, broadcast studio) and its engine: its pages come next
  "march/capture", "march/capture/core", "march/capture/record", "march/capture/compose", "march/capture/peer", "march/capture/demo", "march/capture/filters",
  // the QR encoder (QrCode draws it; tickets and two-factor codes use it): its pages come next
  "march/qr",
  // the location and time family (maps, seat and region pickers, address search; booking, time zones, recurrence, timers): its pages come next
  "march/location", "march/time",
  // the entry and touch family (tags, mentions, emoji, calculator, palettes, bulk editing; swipe rows, one-handed mode, gesture hints; haptics): its pages come next
  "march/entry", "march/touch", "march/behaviors/haptic", "march/components/entry/bulk-edit-table",
  // agents inside apps (the agent loop, tools from commands and forms, the audit log, masking, screen context): its pages come next
  "march/ai/agent", "march/ai/tools", "march/ai/audit", "march/ai/mask", "march/ai/context",
  // the media library family (library, storage, uploads, offline, embeds, share outputs, media tools): its pages come next
  "march/library", "march/media-lib", "march/media-lib/storage", "march/media-lib/embed", "march/media-lib/share",
  "march/media-tools/codecs", "march/media-tools/compress", "march/media-tools/quality", "march/media-tools/flash", "march/media-tools/stats",
  "march/managers/upload", "march/managers/offline", "march/managers/offline/sw", "march/managers/offline/simulate",
  // the office family (spreadsheet, block notes, diff and merge) and its engines (sheet, diff, the collaboration core): its pages come next
  "march/sheet", "march/diff", "march/collab", "march/office",
  "march/components/office/spreadsheet", "march/components/office/diff-viewer", "march/components/office/merge-resolver", "march/components/office/block-notes",
  // the app family (app states, the AI assistant's chat, prompts and approvals, the accessibility panel, unit pickers): its pages come next
  "march/app",
  // agents inside apps (the agent loop, tools from commands and forms, the audit log, masking, screen context): its pages come next
  "march/ai/agent", "march/ai/tools", "march/ai/audit", "march/ai/mask", "march/ai/context",
  // the text family (kinetic type, hand-drawn marks, notes, glossary, spoilers, translations, link previews, consent-gated embeds, code walkthroughs, terminal demos): its pages come next
  "march/text",
  // the workspace family (bulk action bar, filter chips, index rail, grouped lists, search results, speed dial, structure views, import / export, bento grid) and its behaviors (sortable, lasso): its pages come next
  "march/workspace", "march/behaviors/sortable", "march/behaviors/lasso",
  // the forms / account / settings family (confirm buttons, settings kit, account screens, guidance): its pages come next
  "march/confirm", "march/settings", "march/account", "march/guide",
  // the files / device / animation family (file explorer and previews, device sensors and buttons, animated icons and drawings): its pages come next
  "march/files", "march/device", "march/animation",
  // the life / science / company family (calculators, everyday pages, smart home, sports, events, company pages, configurators): its pages come next
  "march/calc", "march/life", "march/home", "march/sports", "march/events", "march/company", "march/configure",
]);
/** Raw bytes per docs file, about (a file is fetched whole: neighbours in package order share one; gzip ≈ 1/4). */
const GROUP_BYTES = 75_000;

/** "march/ui" → "ui", "march" → "core" (the URL and docs folder segment). */
export const slugOf = (subpath) => (subpath === "march" ? "core" : subpath.slice("march/".length).replace(/\.gen\.ts$/, "-gen"));

const flat = (s) => s.replace(/\s+/g, " ").trim();
const docText = (parts) => flat(ts.displayPartsToString(parts ?? []));
const tagMap = (tags) => {
  const out = { params: {}, returns: "", since: "", deprecated: "", example: [], see: [], experimental: false, events: [] };
  for (const t of tags ?? []) {
    const text = docText(t.text);
    if (t.name === "param") { const m = /^(\S+)\s*(?:-\s*)?([\s\S]*)$/.exec(text); if (m) out.params[m[1]] = m[2]; }
    else if (t.name === "returns" || t.name === "return") out.returns = text;
    else if (t.name === "since") out.since = text;
    else if (t.name === "deprecated") out.deprecated = text || "deprecated";
    else if (t.name === "experimental") out.experimental = true;
    else if (t.name === "see") out.see.push(text);
    else if (t.name === "fires" || t.name === "event") out.events.push(text);
  }
  return out;
};

export function collect(root = ROOT) {
  const apis = packageApis(root);
  const entries = new Map();
  for (const [sub, target] of packageEntries(root)) {
    entries.set(sub === "." ? "march" : `march/${sub.slice(2)}`, join(root, target));
  }
  const program = ts.createProgram([...entries.values()], { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, allowImportingTsExtensions: true, noEmit: true, jsx: ts.JsxEmit.Preserve, skipLibCheck: true, allowJs: true });
  const checker = program.getTypeChecker();
  const str = (t, at) => flat(checker.typeToString(t, at, ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseFullyQualifiedType | ts.TypeFormatFlags.WriteArrowStyleSignature).replace(/import\("[^"]+"\)\./g, ""));
  const sigOf = (name, s, at) => {
    const tp = (s.declaration && "typeParameters" in s.declaration ? s.declaration.typeParameters : undefined)?.map((d) => flat(d.getText()));
    const params = s.getParameters().map((p) => {
      const d = p.valueDeclaration;
      const t = checker.getTypeOfSymbolAtLocation(p, d ?? at);
      const opt = !!(d && ts.isParameter(d) && (d.questionToken || d.initializer));
      const rest = !!(d && ts.isParameter(d) && d.dotDotDotToken);
      return { name: p.getName(), type: d && ts.isParameter(d) && d.type ? flat(d.type.getText()) : str(t, at), optional: opt, rest, default: d && ts.isParameter(d) && d.initializer ? flat(d.initializer.getText()) : "" };
    });
    const ret = flat(s.declaration && "type" in s.declaration && s.declaration.type ? s.declaration.type.getText() : str(s.getReturnType(), at));
    const text = `${name}${tp?.length ? `<${tp.join(", ")}>` : ""}(${params.map((p) => `${p.rest ? "..." : ""}${p.name}${p.optional && !p.default ? "?" : ""}: ${p.type}${p.default ? ` = ${p.default}` : ""}`).join(", ")}): ${ret}`;
    return { text, params, returns: ret, tags: tagMap(s.getJsDocTags()), doc: docText(s.getDocumentationComment(checker)) };
  };
  const memberRow = (m, at, isStatic) => {
    const d = m.valueDeclaration ?? m.declarations?.[0];
    if (!d) return null;
    const mods = ts.getCombinedModifierFlags(d);
    // members declared by the platform (Error.message …) belong to its own docs
    if (d.getSourceFile().isDeclarationFile && /node_modules/.test(d.getSourceFile().fileName)) return null;
    if (mods & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected) || m.getName().startsWith("#") || m.getName().startsWith("_")) return null;
    const t = checker.getTypeOfSymbolAtLocation(m, at);
    const sigs = (ts.isMethodDeclaration(d) || ts.isMethodSignature(d)) ? t.getCallSignatures() : [];
    const kind = sigs.length ? "method" : (ts.isGetAccessor(d) || ts.isSetAccessor(d)) ? "accessor" : "property";
    let doc = docText(m.getDocumentationComment(checker));
    const cls = d.parent;
    if (!doc && cls && (ts.isClassDeclaration(cls) || ts.isClassExpression(cls))) for (const h of cls.heritageClauses ?? []) for (const t of h.types) {
      const p = checker.getTypeAtLocation(t).getProperty(m.getName());
      if (p && !doc) doc = docText(p.getDocumentationComment(checker));
    }
    return { name: m.getName(), kind, static: isStatic, readonly: !!(mods & ts.ModifierFlags.Readonly) || (ts.isGetAccessor(d) && !m.declarations?.some(ts.isSetAccessor)),
      signature: sigs.length ? sigs.map((s) => sigOf(m.getName(), s, at).text).join("\n") : `${m.getName()}: ${str(t, at)}`, summary: doc.split(/(?<=\.)\s/)[0] ?? "" };
  };
  const out = [];
  const seen = new Set();
  for (const a of apis) {
    const file = entries.get(a.subpath);
    const sf = file && program.getSourceFile(file);
    const modSym = sf && checker.getSymbolAtLocation(sf);
    if (!modSym) continue;
    const exps = new Map(checker.getExportsOfModule(modSym).map((s) => [s.getName(), s]));
    for (const item of a.items) {
      if (item.kind === "icon") continue;
      const key = `${item.file}#${item.name}`;
      if (seen.has(key)) continue;
      seen.add(key);
      let sym = exps.get(item.name);
      if (!sym) continue;
      if (sym.flags & ts.SymbolFlags.Alias) sym = checker.getAliasedSymbol(sym);
      const decl = sym.valueDeclaration ?? sym.declarations?.[0];
      if (!decl) continue;
      const at = decl;
      const doc = docText(sym.getDocumentationComment(checker));
      const tags = tagMap(sym.getJsDocTags());
      const rec = { subpath: a.subpath, name: item.name, kind: item.kind, file: item.file, doc, since: tags.since, deprecated: tags.deprecated, experimental: tags.experimental, see: tags.see };
      const type = checker.getTypeOfSymbolAtLocation(sym, at);
      if (item.kind === "class") {
        const inst = checker.getDeclaredTypeOfSymbol(sym);
        rec.ctor = type.getConstructSignatures().map((s) => sigOf(`new ${item.name}`, s, at)).map((s) => ({ text: s.text, params: s.params.map((p) => ({ ...p, doc: s.tags.params[p.name] ?? "" })) }));
        const bases = inst.isClassOrInterface() ? checker.getBaseTypes(inst).map((b) => str(b, at)) : [];
        rec.extends = bases;
        rec.members = [
          ...checker.getPropertiesOfType(type).filter((m) => m.getName() !== "prototype").map((m) => memberRow(m, at, true)),
          ...checker.getPropertiesOfType(inst).map((m) => memberRow(m, at, false)),
        ].filter(Boolean);
        rec.events = tags.events;
        rec.signature = `class ${item.name}${bases.length ? ` extends ${bases.join(", ")}` : ""}`;
      } else {
        const sigs = type.getCallSignatures();
        if (sigs.length && item.kind !== "const") {
          const all = sigs.map((s) => sigOf(item.name, s, at));
          rec.signature = all.map((s) => `${item.kind === "component" ? "function " : "function "}${s.text}`).join("\n");
          const main = all[all.length - 1];
          rec.params = main.params.map((p) => ({ ...p, doc: main.tags.params[p.name] ?? Object.values(all.map((x) => x.tags.params[p.name]).filter(Boolean))[0] ?? "" }));
          rec.returns = { type: main.returns, doc: main.tags.returns };
          // a component's props: the members of its first parameter's type
          if (item.kind === "component" && main.params[0]) {
            const pt = checker.getTypeOfSymbolAtLocation(sigs[sigs.length - 1].getParameters()[0], at);
            rec.props = checker.getPropertiesOfType(pt).slice(0, 80).map((m) => {
              const d = m.valueDeclaration ?? m.declarations?.[0];
              // the Turkish text: the prop's `@tr …` JSDoc tag (one source, next to the English)
              const trTag = m.getJsDocTags(checker).find((t) => t.name === "tr");
              const src = d ? `${relative(root, d.getSourceFile().fileName).split("\\").join("/")}:${d.getSourceFile().getLineAndCharacterOfPosition(d.getStart()).line + 1}` : "";
              return { name: m.getName(), type: d && "type" in d && d.type ? flat(d.type.getText()) : str(checker.getTypeOfSymbolAtLocation(m, at), at), optional: !!(m.flags & ts.SymbolFlags.Optional), doc: docText(m.getDocumentationComment(checker)), tr: trTag ? docText(trTag.text) : "", src };
            });
          }
        } else {
          // a value: its type and its content (the initializer as written)
          const vd = ts.isVariableDeclaration(decl) ? decl : null;
          rec.signature = `const ${item.name}: ${vd?.type ? flat(vd.type.getText()) : str(type, at)}`;
          rec.valueType = vd?.type ? flat(vd.type.getText()) : str(type, at);
          const init = vd?.initializer?.getText() ?? "";
          rec.value = init.length > 6000 ? init.slice(0, 6000) + "\n…" : init;
          if (sigs.length) {
            const all = sigs.map((s) => sigOf(item.name, s, at));
            const main = all[all.length - 1];
            rec.params = main.params.map((p) => ({ ...p, doc: main.tags.params[p.name] ?? "" }));
            rec.returns = { type: main.returns, doc: main.tags.returns };
            rec.signature = `const ${item.name}: (${main.params.map((p) => `${p.name}${p.optional ? "?" : ""}: ${p.type}`).join(", ")}) => ${main.returns}`;
            delete rec.value;
          }
        }
      }
      out.push(rec);
    }
  }
  // the common props (`m:color`, `m:tip`…): the members of src/props' CommonProps interface, with their texts
  const propsSf = program.getSourceFile(join(root, "src/props/index.ts").split("\\").join("/")) ?? program.getSourceFiles().find((f) => /src[\\/]props[\\/]index\.ts$/.test(f.fileName));
  const cp = propsSf?.statements.find((s) => ts.isInterfaceDeclaration(s) && s.name.text === "CommonProps");
  out.common = cp ? checker.getTypeAtLocation(cp).getProperties().map((m) => ({ name: m.getName(), doc: docText(m.getDocumentationComment(checker)),
    tr: docText(m.getJsDocTags(checker).find((t) => t.name === "tr")?.text) })) : [];
  return out;
}

/** Component metadata (status, since) by name, from the component folders. */
function componentMeta(root) {
  const out = new Map();
  const base = join(root, "src/components");
  for (const cat of readdirSync(base, { withFileTypes: true }).filter((d) => d.isDirectory())) {
    for (const d of readdirSync(join(base, cat.name), { withFileTypes: true }).filter((x) => x.isDirectory())) {
      const p = join(base, cat.name, d.name, "meta.ts");
      if (!existsSync(p)) continue;
      const s = readFileSync(p, "utf8");
      const g = (k) => new RegExp(`${k}:\\s*"([^"]*)"`).exec(s)?.[1] ?? "";
      out.set(g("name"), { status: g("status"), since: g("since") });
    }
  }
  return out;
}

/**
 * The long-form docs of an export: docs/api/<slug>/<name>.md (English) and <name>.tr.md (Turkish, what the Turkish site
 * shows). On a case-insensitive disk `tabs` and `Tabs` would share a file: an export whose name has a twin in its
 * subpath differing only in case, and starts lower-case, takes `<name>.lc.md` / `<name>.lc.tr.md`.
 */
export const mdPath = (subpath, name, lang = "en", twins = null) =>
  `${DOCS}/${slugOf(subpath)}/${name}${twins?.has(`${subpath}#${name.toLowerCase()}`) && /^[a-z_$]/.test(name) ? ".lc" : ""}${lang === "tr" ? ".tr" : ""}.md`;
/** The subpath#lower-case names that two exports share (see mdPath). */
export const caseTwins = (recs) => {
  const n = new Map();
  for (const r of recs) { const k = `${r.subpath}#${r.name.toLowerCase()}`; n.set(k, (n.get(k) ?? 0) + 1); }
  return new Set([...n].filter(([, c]) => c > 1).map(([k]) => k));
};
/** Words a long-form doc has at least (prose and code): one sentence does not teach an export. */
export const MD_MIN_WORDS = 120;

/**
 * The API reference files, from March's sources and docs only (a site adds its own links: the page that shows an
 * export).
 */
export function generate(root = ROOT) {
  const recs = collect(root);
  const tr = JSON.parse(readFileSync(join(root, "docs/api.tr.json"), "utf8"));
  const meta = componentMeta(root);
  const twins = caseTwins(recs);
  const readMd = (p) => (existsSync(join(root, p)) ? readFileSync(join(root, p), "utf8") : "");
  const files = {};
  // groups: subpaths in package order, packed to at least GROUP_BYTES
  const bySub = new Map();
  for (const r of recs) {
    const m = meta.get(r.name);
    const md = readMd(mdPath(r.subpath, r.name, "en", twins)), mdTr = readMd(mdPath(r.subpath, r.name, "tr", twins));
    const doc = { ...r, tr: tr[r.subpath]?.[r.name] ?? "", md, mdTr, ...(r.props ? { props: r.props.map(({ src, ...p }) => (p.tr ? p : (({ tr, ...q }) => q)(p))) } : {}),
      status: r.deprecated ? "deprecated" : r.experimental ? "experimental" : m?.status || "stable", since: r.since || m?.since || "0.1.0" };
    delete doc.file;
    if (!bySub.has(r.subpath)) bySub.set(r.subpath, []);
    bySub.get(r.subpath).push(doc);
  }
  // docs files: exports in package order, cut every GROUP_BYTES (the index names each export's file)
  const fileOf = new Map();
  const parts = [[]];
  let bytes = 0;
  for (const docs of bySub.values()) for (const d of docs) {
    const n = JSON.stringify(d).length;
    if (bytes && bytes + n > GROUP_BYTES) { parts.push([]); bytes = 0; }
    parts[parts.length - 1].push(d); bytes += n;
    fileOf.set(`${d.subpath}#${d.name}`, parts.length);
  }
  parts.forEach((docs, i) => { files[`${OUT}/docs-${i + 1}.json`] = JSON.stringify(Object.fromEntries(docs.map((d) => [`${d.subpath}#${d.name}`, d]))); });
  // search index, one file per language: subpaths in package order, items [name, kind, summary, status, docs file]
  const icons = packageApis(root).reduce((s, a) => s + a.items.filter((i) => i.kind === "icon").length, 0);
  for (const lang of ["en", "tr"]) {
    files[`${OUT}/index.${lang}.json`] = JSON.stringify({ icons, subpaths: [...bySub].map(([subpath, docs]) => ({ subpath, slug: slugOf(subpath),
      items: docs.map((d) => [d.name, d.kind, clip((lang === "tr" && d.tr) || firstSentence(d.doc)), d.status, fileOf.get(`${d.subpath}#${d.name}`)]) })),
      // the common props' texts in this language: [name, text] (the playground's Properties)
      common: recs.common.map((c) => [c.name, (lang === "tr" && c.tr) || c.doc]) });
  }
  const hasMd = (r) => ["en", "tr"].every((l) => existsSync(join(root, mdPath(r.subpath, r.name, l, twins))));
  const missingMd = recs.filter((r) => !hasMd(r)).map((r) => `${r.subpath} › ${r.name}`);
  // a long-form doc teaches: at least MD_MIN_WORDS words in each language, and an example (a code block)
  const thinMd = recs.flatMap((r) => ["en", "tr"].map((l) => mdPath(r.subpath, r.name, l, twins)).filter((p) => existsSync(join(root, p)))
    .filter((p) => { const t = readMd(p); return t.split(/\s+/).filter(Boolean).length < MD_MIN_WORDS || !t.includes("```"); }));
  const undocMembers = recs.flatMap((r) => (r.members ?? []).filter((m) => !m.summary).map((m) => `${r.subpath} › ${r.name}.${m.name}`));
  const mdDone = [...MD_PENDING].filter((sub) => recs.some((r) => r.subpath === sub) && recs.filter((r) => r.subpath === sub).every(hasMd));
  // every component prop declared in March's sources: an English JSDoc and its `@tr` Turkish (the playground's
  // Properties and the API page show them), one row per declaration
  const undocProps = [...new Map(recs.flatMap((r) => (r.props ?? []).filter((p) => p.src.startsWith("src/") && (!p.doc || !p.tr))
    .map((p) => [`${p.src} ${p.name}`, `${p.src} ${r.name}.${p.name}${p.doc ? "" : " (English)"}${p.tr ? "" : " (@tr)"}`]))).values(),
    ...(recs.common.length ? recs.common.filter((c) => !c.doc || !c.tr).map((c) => `src/props/index.ts CommonProps.${c.name}`) : ["src/props/index.ts: the CommonProps interface is missing"])];
  return { files, recs, missingMd: missingMd.filter((m) => !MD_PENDING.has(m.split(" › ")[0])), thinMd, mdDone, undocMembers, undocProps };
}

/** The index keeps a short summary (the docs file has the full one). */
const clip = (s) => (s.length > 120 ? s.slice(0, 117).replace(/\s+\S*$/, "") + " …" : s);
const firstSentence = (s) => { const m = /^[\s\S]*?[.!?](?=\s|$)/.exec(s); const t = (m ? m[0] : s).trim(); return t.length > 220 ? t.slice(0, 217).replace(/\s+\S*$/, "") + " …" : t; };

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = process.argv[2] ? resolve(process.argv[2]) : null;
  const { files, recs } = generate();
  if (out) for (const [rel, text] of Object.entries(files)) { mkdirSync(dirname(join(out, rel)), { recursive: true }); writeFileSync(join(out, rel), text); }
  const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
  console.log(`${recs.length} exports; ${Object.keys(files).length} files${out ? ` in ${join(out, OUT)}` : ""}: ${Object.entries(files).map(([f, t]) => `${f.split("/").pop()} ${kb(t.length)}`).join(", ")}`);
}
