// march/editors/types: the built-in file types of March's IDE. Each one's editor is a chunk of its own, loaded when a
// file of its kind is first opened; until then a type costs one small object here.
//
//   import { builtinTypes } from "march/editors/types"
//   <AppUI plugins={[codeEditorPlugin(), editorsPlugin(builtinTypes)]} … />
//
// Custom editors: .theme.json (ThemeEditor), .anim.json (KeyframeTimeline), .flow.json (FlowCanvas), .i18n.json
// (translation table), openapi.json / .api.json, .env (masked variables), .srt / .vtt / .lrc (cue timing), .led.json
// (LED pixel art), .chart.json (form + live chart), .mock.json (record collections), .editor.json (a form editor's
// own visual editor). Form editors (march.editor/1, the same format a project's *.editor.json uses): .seo.json,
// .routes.json, march.project.json, .db.json, .palette.json, .easing.json, .icons.json.
import { defineFileType, stableJson, type FileTypeSpec } from "./index.ts";
import { editorJsonType, type EditorDef } from "./form.ts";

type View = { [k: string]: (p: { file: import("./index.ts").AppFile; ctx: import("./index.ts").EditorMountContext }) => unknown };
/** A file type whose editor is the export `name` of a lazily loaded module. */
const custom = (o: Omit<FileTypeSpec<View>, "mount" | "load">, load: () => Promise<unknown>, name: string): FileTypeSpec<View> =>
  defineFileType<View>({ ...o, load: load as () => Promise<View>, mount: (file, m, ctx) => m[name]!({ file, ctx }) });
const json = (v: unknown): (() => string) => () => stableJson(v);

// ------------------------------------------------------------------------------------------------- custom editors
/** .theme.json: a theme draft in the ThemeEditor with its live preview. */
export const themeType = custom({
  id: "theme", title: "Tema · Theme", match: { suffix: [".theme.json"] }, description: "Colors, type, shape and motion of a theme with a live preview",
  newFile: [{ title: "Tema", name: "brand.theme.json", group: "Tasarım", text: json({ name: "My theme", light: {}, dark: {} }) }],
}, () => import("./views/theme.ts"), "ThemeFile");

/** .anim.json: keyframe tracks in the KeyframeTimeline. */
export const animType = custom({
  id: "anim", title: "Animasyon · Animation", match: { suffix: [".anim.json"] }, description: "Keyframe tracks played with the motion engine",
  newFile: [{ title: "Animasyon", name: "intro.anim.json", group: "Tasarım", text: json({ duration: 1600, tracks: [
    { id: "t1", target: "logo", prop: "x", keys: [{ at: 0, value: -80 }, { at: 800, value: 0, easing: "out" }] },
    { id: "t2", target: "logo", prop: "opacity", keys: [{ at: 0, value: 0 }, { at: 600, value: 1 }] },
  ] }) }],
}, () => import("./views/anim.ts"), "AnimFile");

/** .flow.json: a march.flow/v1 document on the FlowCanvas with its palette. */
export const flowType = custom({
  id: "flow", title: "Akış · Flow", match: { suffix: [".flow.json"] }, description: "A node flow (march.flow/v1) on the canvas",
  newFile: [{ title: "Akış", name: "orders.flow.json", group: "Veri", text: json({ schema: "march.flow/v1", name: "New flow", nodes: [], edges: [] }) }],
}, () => import("./views/flow.ts"), "FlowFile");

/** .i18n.json: every key and language in one translation table. */
export const i18nType = custom({
  id: "i18n", title: "Çeviriler · Translations", match: { suffix: [".i18n.json"] }, description: "Every key and language in one table; missing texts marked",
  newFile: [{ title: "Çeviriler", name: "app.i18n.json", group: "Veri", text: json({ en: { hello: "Hello" }, tr: { hello: "Merhaba" } }) }],
}, () => import("./views/i18n.ts"), "I18nFile");

/** openapi.json / .api.json: the API info and its endpoints. */
export const openApiType = custom({
  id: "openapi", title: "API · OpenAPI", match: { suffix: [".api.json"], names: ["openapi.json"] }, description: "API info and endpoints",
  // an .api.json that is not OpenAPI (another tool's) passes to the next type
  accept: (f) => /openapi\.json$/i.test(f.path) || /"(openapi|swagger)"\s*:/.test(f.text().slice(0, 400)) || !f.text().trim(),
  newFile: [{ title: "API (OpenAPI)", name: "openapi.json", group: "Veri", text: json({ openapi: "3.1.0", info: { title: "My API", version: "1.0.0" }, paths: { "/items": { get: { summary: "List items", responses: { "200": { description: "OK" } } } } } }) }],
}, () => import("./views/openapi.ts"), "OpenApiFile");

/** .env files: variables with masked values, comments kept. */
export const envType = custom({
  id: "env", title: "Ortam · Environment", match: { names: [".env"], regex: /(^|\/)\.env\.[\w.-]+$/ }, description: "Variables with masked values",
  newFile: [{ title: "Ortam değişkenleri", name: ".env.example", group: "Proje", text: () => "# Copy to .env and fill in\nAPI_URL=https://api.example.com\nAPI_KEY=\n" }],
}, () => import("./views/env.ts"), "EnvFile");

/** .srt / .vtt / .lrc: caption and lyrics cues with their timing. */
export const captionsType = custom({
  id: "captions", title: "Altyazı · Captions", match: { suffix: [".srt", ".vtt", ".lrc"] }, description: "Cue timing and text (SRT, WebVTT, LRC lyrics)",
  newFile: [
    { title: "Altyazı (WebVTT)", name: "captions.vtt", group: "Medya", text: () => "WEBVTT\n\n00:00:00.000 --> 00:00:02.500\nHello!\n" },
    { title: "Altyazı (SRT)", name: "captions.srt", group: "Medya", text: () => "1\n00:00:00,000 --> 00:00:02,500\nHello!\n" },
    { title: "Şarkı sözü zamanlaması (LRC)", name: "song.lrc", group: "Medya", text: () => "[00:00.00]First line\n[00:04.00]Second line\n" },
  ],
}, () => import("./views/captions.ts"), "CaptionsFile");

/** .led.json: LED pixel art, frame by frame, with a live LED preview. */
export const ledType = custom({
  id: "led", title: "LED çizimi · LED sprite", match: { suffix: [".led.json"] }, description: "Pixel art for LED boards, frame by frame",
  newFile: [{ title: "LED çizimi", name: "heart.led.json", group: "Medya", text: () => stableJson({ fps: 4, palette: { r: "#ff3b5c" }, frames: [[".rr.rr..", "rrrrrrr.", "rrrrrrr.", ".rrrrr..", "..rrr...", "...r....", "........", "........"]] }, { width: 120 }) }],
}, () => import("./views/led.ts"), "LedFile");

/** .chart.json: chart data in a form with the live chart beside it. */
export const chartType = custom({
  id: "chart", title: "Grafik · Chart", match: { suffix: [".chart.json"] }, description: "Chart data with the live chart beside it",
  newFile: [{ title: "Grafik", name: "sales.chart.json", group: "Veri", text: json({ kind: "bar", title: "Sales", labels: ["Q1", "Q2", "Q3", "Q4"], series: [{ name: "2026", values: [12, 18, 15, 24] }] }) }],
}, () => import("./views/chart.ts"), "ChartFile");

/** .mock.json: record collections of a mock backend in the TreeEditor. */
export const mockType = custom({
  id: "mock", title: "Örnek veri · Mock data", match: { suffix: [".mock.json"] }, description: "Collections of records for a mock backend",
  newFile: [{ title: "Örnek veri", name: "seed.mock.json", group: "Veri", text: json({ users: [{ id: 1, name: "Ada" }, { id: 2, name: "Can" }] }) }],
}, () => import("./views/mock.ts"), "MockFile");

/** .editor.json: the visual editor of a march.editor/1 form editor definition. */
export const editorDefType = custom({
  id: "editor-def", title: "Form düzenleyici · Form editor", match: { suffix: [".editor.json"] }, priority: 11,
  description: "Fields of a march.editor/1 form editor with its form live beside them",
  newFile: [{ title: "Form düzenleyici (editor.json)", name: "settings.editor.json", group: "Proje", text: json({
    format: "march.editor/1", title: "Settings", "x-tr": "Ayarlar", match: { suffix: [".settings.json"] },
    schema: { type: "object", required: ["name"], properties: { name: { type: "string", title: "Name", "x-tr": "Ad", default: "My app" }, dark: { type: "boolean", title: "Dark mode", "x-tr": "Koyu mod" } } },
  }) }],
}, () => import("./views/editor-def.ts"), "EditorDefFile");

// ------------------------------------------------------------------------------------------------- form editors
const S = (title: string, tr: string, more: Record<string, unknown> = {}): Record<string, unknown> => ({ type: "string", title, "x-tr": tr, ...more });

/** march.editor/1 definitions of the built-in form file types (also good examples of the format). */
export const FORM_DEFS: Record<string, EditorDef> = {
  seo: { format: "march.editor/1", id: "seo", title: "SEO", "x-tr": "SEO", group: "Web", match: { suffix: [".seo.json"] }, description: "Title, description and share card of a page",
    schema: { type: "object", required: ["title"], properties: {
      title: S("Title", "Başlık", { maxLength: 60, default: "My page" }), description: S("Description", "Açıklama", { maxLength: 160, widget: "textarea" }),
      canonical: S("Canonical URL", "Asıl adres", { format: "uri" }), robots: S("Robots", "Arama robotları", { enum: ["index,follow", "noindex", "noindex,nofollow"], default: "index,follow" }),
      share: { type: "object", title: "Share card", "x-tr": "Paylaşım kartı", properties: { image: S("Image", "Görsel", { options: { placeholder: "/og.png" } }), card: S("Card", "Kart", { enum: ["summary", "summary_large_image"], default: "summary_large_image" }) } },
    } } as EditorDef["schema"],
    view: { component: "LinkCard", props: { title: "$.title", description: "$.description", href: "$.canonical" } } },
  routes: { format: "march.editor/1", id: "routes", title: "Routes", "x-tr": "Sayfa yolları", group: "Web", match: { suffix: [".routes.json"] }, description: "The app's pages: path, component and title",
    schema: { type: "object", properties: { routes: { type: "array", title: "Routes", "x-tr": "Yollar", items: { type: "object", required: ["path"], properties: {
      path: S("Path", "Yol", { pattern: "^/", default: "/" }), component: S("Component", "Bileşen", { options: { placeholder: "./pages/Home.tsx" } }),
      title: S("Title", "Başlık"), auth: { type: "boolean", title: "Sign-in required", "x-tr": "Giriş gerekli" },
    } } } } } as EditorDef["schema"] },
  project: { format: "march.editor/1", id: "march-project", title: "March project", "x-tr": "March projesi", group: "Proje", match: { names: ["march.project.json"] }, description: "Name, entry, backend and features of a March project",
    schema: { type: "object", required: ["name", "entry"], properties: {
      name: S("Name", "Ad", { default: "my-app" }), description: S("Description", "Açıklama", { widget: "textarea" }), entry: S("Entry", "Giriş dosyası", { default: "src/main.tsx" }),
      backend: S("Backend URL", "Sunucu adresi", { format: "uri", options: { placeholder: "https://api.example.com" } }),
      mock: { type: "boolean", title: "Mock backend", "x-tr": "Sahte sunucu", default: true }, seed: S("Mock seed", "Örnek veri dosyası", { options: { placeholder: "seed.mock.json" } }),
      features: { type: "array", title: "Features", "x-tr": "Özellikler", items: { type: "string", enum: ["auth", "roles", "settings", "i18n", "offline", "collab", "themes", "import-export"] } },
      dependencies: { type: "object", title: "Packages", "x-tr": "Paketler", additionalProperties: { type: "string" }, description: "name → exact version" },
    } } as EditorDef["schema"], ui: { order: ["name", "description", "entry", "backend", "mock", "seed", "features", "dependencies"] } },
  db: { format: "march.editor/1", id: "db", title: "Database", "x-tr": "Veritabanı", group: "Veri", match: { suffix: [".db.json"] }, description: "Tables and their fields",
    schema: { type: "object", properties: { name: S("Name", "Ad", { default: "app" }), version: { type: "integer", title: "Version", "x-tr": "Sürüm", minimum: 1, default: 1 },
      tables: { type: "array", title: "Tables", "x-tr": "Tablolar", items: { type: "object", required: ["name"], properties: {
        name: S("Table", "Tablo"), key: S("Key", "Anahtar", { default: "id" }), indexes: { type: "array", title: "Indexes", "x-tr": "Dizinler", items: { type: "string" } },
        fields: { type: "object", title: "Fields", "x-tr": "Alanlar", additionalProperties: { type: "string" }, description: "name → text, number, bool, date, json…" },
      } } } } } as EditorDef["schema"] },
  palette: { format: "march.editor/1", id: "palette", title: "Palette", "x-tr": "Renk paleti", group: "Tasarım", match: { suffix: [".palette.json"] }, description: "Named colors",
    schema: { type: "object", properties: { name: S("Name", "Ad", { default: "Brand" }), colors: { type: "array", title: "Colors", "x-tr": "Renkler", items: { type: "object", properties: {
      name: S("Name", "Ad"), value: S("Color", "Renk", { format: "color", default: "#f2801f" }),
    } } } } } as EditorDef["schema"] },
  easing: { format: "march.editor/1", id: "easing", title: "Easing", "x-tr": "Yumuşatma eğrisi", group: "Tasarım", match: { suffix: [".easing.json"] }, description: "A named cubic-bezier with its duration",
    schema: { type: "object", properties: { name: S("Name", "Ad", { default: "pop" }), curve: S("Curve", "Eğri", { widget: "curve", default: "cubic-bezier(.2,.8,.2,1.2)" }),
      duration: { type: "integer", title: "Duration", "x-tr": "Süre", minimum: 50, maximum: 2000, default: 320, unit: "ms" } } } as EditorDef["schema"] },
  icons: { format: "march.editor/1", id: "icons", title: "Icon set", "x-tr": "İkon seti", group: "Tasarım", match: { suffix: [".icons.json"] }, description: "The icons an app uses, by role",
    schema: { type: "object", properties: { pack: S("Pack", "Paket", { default: "march" }), icons: { type: "array", title: "Icons", "x-tr": "İkonlar", items: { type: "object", properties: {
      role: S("Role", "Görev", { options: { placeholder: "save" } }), icon: S("Icon", "İkon", { widget: "icon" }),
    } } } } } as EditorDef["schema"] },
};
/** The form file types (march.editor/1 definitions above). */
export const formTypes: FileTypeSpec<undefined>[] = Object.values(FORM_DEFS).map((d) => editorJsonType(d));

/** Every built-in file type. */
export const builtinTypes: readonly FileTypeSpec<never>[] = [
  themeType, animType, flowType, i18nType, openApiType, envType, captionsType, ledType, chartType, mockType, editorDefType, ...formTypes,
] as unknown as readonly FileTypeSpec<never>[];
