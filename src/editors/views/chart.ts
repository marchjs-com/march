// .chart.json → a chart editor (march/editors/types). The file describes a chart: its kind (line, area, bar, pie),
// title, category labels and series of numbers. The form edits it; the chart beside it is the real March chart, so a
// changed number animates into place as it will in the app.
import { h } from "../../dom/h.ts";
import { computed, untrack } from "../../core/reactive.ts";
import { t } from "../../core/i18n.ts";
import { LineChart, AreaChart } from "../../components/data/line-chart/index.ts";
import { BarChart } from "../../components/data/bar-chart/index.ts";
import { PieChart } from "../../components/data/pie-chart/index.ts";
import { FormFields, type EditorSchema } from "../form.ts";
import { createEditorDoc, DocGuard, stableJson, type AppFile, type EditorMountContext } from "../index.ts";

/** A chart file. */
export interface ChartDoc { kind: "line" | "area" | "bar" | "pie"; title?: string; labels: string[]; series: { name: string; values: number[] }[]; stacked?: boolean }
/** The form of a chart file (also its march.editor/1 schema). */
export const CHART_SCHEMA: EditorSchema = { type: "object", required: ["kind"], properties: {
  kind: { type: "string", title: "Kind", "x-tr": "Tür", enum: ["line", "area", "bar", "pie"], default: "bar" },
  title: { type: "string", title: "Title", "x-tr": "Başlık" },
  stacked: { type: "boolean", title: "Stacked", "x-tr": "Üst üste" },
  labels: { type: "array", title: "Labels", "x-tr": "Etiketler", items: { type: "string" } },
  series: { type: "array", title: "Series", "x-tr": "Seriler", items: { type: "object", properties: {
    name: { type: "string", title: "Name", "x-tr": "Ad" },
    values: { type: "array", title: "Values", "x-tr": "Değerler", items: { type: "number" }, widget: "list" },
  } } },
} };
/** The chart's rows: one per label, a column per series. */
export const rowsOf = (d: ChartDoc): Record<string, unknown>[] => d.labels.map((x, i) => Object.fromEntries([["x", x], ...d.series.map((s, j) => [`s${j}`, Number(s.values[i] ?? 0)])]));

/** A .chart.json file: the form and the live chart. */
export function ChartFile(props: { file: AppFile; ctx: EditorMountContext }): unknown {
  const doc = createEditorDoc<ChartDoc>(props.file, {
    parse: (text) => { const v = JSON.parse(text) as ChartDoc; if (!v || !Array.isArray(v.labels) || !Array.isArray(v.series)) throw new Error(t`A chart needs "labels" and "series".`); return v; },
    serialize: (d) => stableJson(d, { order: ["kind", "title", "stacked", "labels", "series", "name", "values"] }),
  });
  return h(DocGuard as (p: Record<string, unknown>) => unknown, {
    doc, ctx: props.ctx,
    children: (value: () => ChartDoc) => {
      const rows = computed(() => rowsOf(value()));
      const ys = computed(() => value().series.map((_, j) => `s${j}`));
      const names = computed(() => value().series.map((s) => s.name));
      // the chart is drawn again only when its kind or series count changes; data changes animate inside it
      const shape = computed(() => `${value().kind}:${ys().length}`);
      return h("div", { class: "m-ed-split" },
        h("div", { class: "m-ed-pad" }, h(FormFields, { schema: CHART_SCHEMA, value: () => value() as unknown as Record<string, unknown>, onChange: (v: Record<string, unknown>) => doc.set(v as unknown as ChartDoc, { label: t`Edit chart`, merge: "chart" }), label: t`Chart` })),
        h("div", { class: "m-ed-view m-ed-chart" },
          h("h3", { class: "m-ed-chart-title" }, () => value().title ?? ""),
          () => {
            const kind = shape().split(":")[0];
            return untrack(() => {
              const common = { data: rows, x: "x", get y() { return ys(); }, get series() { return names(); } };
              if (kind === "pie") return h(PieChart, { data: rows, x: "x", y: "s0", donut: true });
              if (kind === "bar") return h(BarChart, { ...common, get stacked() { return !!value().stacked; } });
              return h(kind === "area" ? AreaChart : LineChart, common);
            });
          }));
    },
  });
}
