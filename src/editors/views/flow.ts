// .flow.json → FlowCanvas with its palette (march/editors/types). The file is a "march.flow/v1" document. Node types
// come from FlowCanvas's sample set; a type the file uses but the set does not know gets a plain node type of its own
// (its ports read from the edges), so any flow opens. Panning and zooming do not change the file.
import { h } from "../../dom/h.ts";
import { effect, untrack, onCleanup } from "../../core/reactive.ts";
import { t } from "../../core/i18n.ts";
import { FlowCanvas } from "../../components/composite/flow-canvas/index.ts";
import { FlowPalette } from "../../components/composite/flow-palette/index.ts";
import { createFlow, validateFlow, type FlowDoc, type FlowNodeType } from "../../components/composite/flow-canvas/model.ts";
import { sampleTypes } from "../../components/composite/flow-canvas/sample.ts";
import { createEditorDoc, DocGuard, stableJson, type AppFile, type EditorMountContext } from "../index.ts";

/** The sample types plus a plain type for every unknown one in the document (ports from its edges). */
export function typesFor(doc: FlowDoc, known: readonly FlowNodeType[] = sampleTypes): FlowNodeType[] {
  const out = [...known], have = new Set(known.map((x) => x.type));
  const nodeType = new Map(doc.nodes.map((n) => [n.id, n.type]));
  const ports = new Map<string, { in: Set<string>; out: Set<string> }>();
  const of = (type: string) => { let p = ports.get(type); if (!p) { p = { in: new Set(), out: new Set() }; ports.set(type, p); } return p; };
  for (const n of doc.nodes) if (!have.has(n.type)) of(n.type);
  for (const e of doc.edges) {
    const [fn, fp] = e.from.split("."), [tn, tp] = e.to.split(".");
    const ft = nodeType.get(fn ?? ""), tt = nodeType.get(tn ?? "");
    if (ft && !have.has(ft) && fp) of(ft).out.add(fp);
    if (tt && !have.has(tt) && tp) of(tt).in.add(tp);
  }
  for (const [type, p] of ports) out.push({ type, label: type, category: t`From the file`, inputs: [...p.in].map((id) => ({ id, label: id })), outputs: [...p.out].map((id) => ({ id, label: id })) } as FlowNodeType);
  return out;
}
const noView = (d: FlowDoc): FlowDoc => { const { viewport: _v, ...rest } = d; return rest as FlowDoc; };

/** A .flow.json file on the flow canvas. */
export function FlowFile(props: { file: AppFile; ctx: EditorMountContext }): unknown {
  const doc = createEditorDoc<FlowDoc>(props.file, {
    parse: (text) => { const v = JSON.parse(text) as FlowDoc; const e = validateFlow(v); if (e.length) throw new Error(e[0]); return v; },
    serialize: (d) => stableJson(noView(d), { order: ["schema", "name", "nodes", "edges", "groups", "id", "type", "label", "x", "y", "data", "from", "to"] }),
  });
  return h(DocGuard as (p: Record<string, unknown>) => unknown, {
    doc, ctx: props.ctx,
    children: (value: () => FlowDoc) => {
      const first = untrack(value);
      const store = createFlow({ types: typesFor(first), doc: first, undo: false });
      let loading = false;
      // the file changed elsewhere (text view, git): the canvas loads it
      effect(() => { const v = value(); untrack(() => { if (stableJson(noView(store.toJSON())) !== stableJson(noView(v))) { loading = true; store.load(v); loading = false; } }); });
      // the canvas changed: the file follows (one undo step per gesture kind)
      effect(() => { store.nodes(); store.edges(); store.groups(); store.name(); if (!loading) untrack(() => doc.set(store.toJSON(), { label: t`Edit flow`, merge: "flow" })); });
      onCleanup(() => store.resetRun());
      return h("div", { class: "m-ed-flow" }, h(FlowPalette, { flow: store }), h(FlowCanvas, { flow: store, minimap: true, label: () => props.file.path }));
    },
  });
}
