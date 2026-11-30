// The meaning of march.project.json in one place: its JSON Schema (march.editor/1), grouped, with a Turkish
// explanation of every key, what it changes in the build / preview / deploy, its default and what removing it does.
// MarchIDE's project layout reads the manifest with these keys; the march.project.json editor draws its form from it,
// and `checkProject` gives the same Turkish messages wherever a manifest is checked.
import type { EditorSchema } from "./form.ts";

/** One key of march.project.json as the editor explains it. */
export interface ProjectKey {
  key: string;
  group: ProjectGroup;
  /** What it is (Turkish, one line). */
  help: string;
  /** Its effect when set: build, preview, deploy (Turkish). */
  effect?: string;
  /** What removing it changes (Turkish). */
  remove?: string;
  /** Required keys cannot be removed. */
  required?: boolean;
  schema: EditorSchema;
}
export type ProjectGroup = "Proje" | "Özellikler" | "Bağımlılıklar" | "Backend / API" | "Dil" | "Tema" | "Derleme" | "Yayın";
/** The groups in the order the editor shows them. */
export const PROJECT_GROUPS: readonly ProjectGroup[] = ["Proje", "Özellikler", "Bağımlılıklar", "Backend / API", "Dil", "Tema", "Derleme", "Yayın"];
const S = (title: string, tr: string, more: Partial<EditorSchema> = {}): EditorSchema => ({ type: "string", title, "x-tr": tr, ...more });
const FEATURES = ["auth", "roles", "settings", "i18n", "offline", "collab", "themes", "import-export", "undo", "mobile", "a11y"];

/** Every known key of march.project.json. */
export const PROJECT_KEYS: readonly ProjectKey[] = [
  { key: "name", group: "Proje", required: true, help: "Projenin kimliği: küçük harf, rakam ve tire (zip ve klasör adı olur).", effect: "Dışa aktarılan zip'in klasör adı ve projenin anahtarı.",
    schema: S("Name", "Ad", { pattern: "^[a-z0-9][a-z0-9-]*$", maxLength: 60, default: "my-app" }) },
  { key: "title", group: "Proje", help: "İnsanların göreceği ad (IDE başlığı, galeri kartı).", effect: "MarchIDE'nin başlık çubuğu ve proje listesi bunu gösterir.", remove: "Başlık yerine ad (name) görünür.",
    schema: S("Title", "Başlık", { maxLength: 80 }) },
  { key: "description", group: "Proje", help: "Projenin ne yaptığı, bir iki cümle.", effect: "IDE'nin başlık notu ve galeri kartı.", remove: "Açıklama boş görünür.",
    schema: S("Description", "Açıklama", { widget: "textarea", maxLength: 300 }) },
  { key: "kind", group: "Proje", help: "Projenin türü: web sitesi mi, uygulama mı.", effect: "Galeride kategori; site türünde SEO ve önceden çizim önerilir.", remove: "Tür belirsiz kalır (\"app\" sayılır).",
    schema: S("Kind", "Tür", { enum: ["app", "website", "library", "game"], default: "app" }) },
  { key: "entry", group: "Proje", help: "Uygulamanın giriş dosyası: varsayılan dışa aktarımı önizlemede çizilir.", effect: "Derleme bu dosyadan başlar.", remove: "Varsayılana döner: src/main.tsx.",
    schema: S("Entry", "Giriş dosyası", { default: "src/main.tsx", pattern: "\\.[jt]sx?$" }) },
  { key: "tags", group: "Proje", help: "Galeride arama ve süzme için etiketler.", remove: "Galeride etiketsiz görünür.",
    schema: { type: "array", title: "Tags", "x-tr": "Etiketler", items: { type: "string" } } },
  { key: "features", group: "Özellikler", help: "Projenin öne çıkan özellikleri, birer cümle (galeri kartında ve proje sayfasında listelenir).", effect: "Galeri ve proje ayrıntısı bunları gösterir; derlemeyi etkilemez.", remove: "Galeride özellik listesi görünmez.",
    schema: { type: "array", title: "Features", "x-tr": "Özellikler", items: { type: "string" } } },
  { key: "kits", group: "Özellikler", help: "Projenin kullandığı ortak kitler (giriş, roller, ayarlar, çeviri, çevrimdışı, ortak çalışma…).", effect: "Her biri ilgili kitin parçalarını projeye bağlar.", remove: "Hiçbir ortak kit açık sayılmaz.",
    schema: { type: "array", title: "Kits", "x-tr": "Kitler", items: { type: "string", enum: FEATURES } } },
  { key: "blocks", group: "Özellikler", help: "Sayfada kullanılan March blokları (galeri ve tasarımcı için bilgi).", remove: "Blok listesi galeride görünmez; derlemeyi etkilemez.",
    schema: { type: "array", title: "Blocks", "x-tr": "Bloklar", items: { type: "string" } } },
  { key: "dependencies", group: "Bağımlılıklar", help: "Üçüncü taraf paketler: ad → tam sürüm (\"dayjs\": \"1.11.13\"). CDN'den ESM olarak gelir, önbelleğe alınır.", effect: "Derleme, önizleme ve tip denetimi bu paketleri tanır (import map).", remove: "Paketler kaldırılır; onları içe aktaran dosyalar hata verir.",
    schema: { type: "object", title: "Packages", "x-tr": "Paketler", additionalProperties: { type: "string", pattern: "^\\d+\\.\\d+\\.\\d+" } } },
  { key: "backend", group: "Backend / API", help: "Gerçek sunucunun adresi. Boşsa uygulama tarayıcıdaki sahte (mock) sunucuyla çalışır.", effect: "Önizleme ve yayın, API çağrılarını bu adrese yapar.", remove: "Uygulama sahte sunucuya döner.",
    schema: { type: "object", title: "Backend", "x-tr": "Sunucu", properties: { url: S("Base URL", "Adres", { format: "uri", options: { placeholder: "https://api.example.com" } }) } } },
  { key: "mock", group: "Backend / API", help: "Sahte sunucunun başlangıç verisi (projede bir .mock.json dosyası).", effect: "Önizleme bu kayıtlarla açılır.", remove: "Sahte sunucu boş başlar.",
    schema: { type: "object", title: "Mock", "x-tr": "Sahte sunucu", properties: { seed: S("Seed file", "Örnek veri dosyası", { pattern: "\\.mock\\.json$", options: { placeholder: "data/seed.mock.json" } }), latency: { type: "integer", title: "Latency", "x-tr": "Gecikme", minimum: 0, maximum: 3000, unit: "ms" } } } },
  { key: "api", group: "Backend / API", help: "API tanımı (OpenAPI dosyası): istemci, belgeler ve sözleşme testleri bundan üretilir.", remove: "API belgeleri ve sözleşme testleri üretilmez.",
    schema: S("OpenAPI file", "OpenAPI dosyası", { options: { placeholder: "data/openapi.json" } }) },
  { key: "languages", group: "Dil", help: "Uygulamanın dilleri ve varsayılanı (çeviriler lang.json / .i18n.json dosyalarında).", effect: "Önizlemenin dil seçicisi bu dilleri listeler; yayında dil yolları üretilir.", remove: "Uygulama tek dilli sayılır.",
    schema: { type: "object", title: "Languages", "x-tr": "Diller", properties: { default: S("Default", "Varsayılan", { default: "tr" }), list: { type: "array", title: "Languages", "x-tr": "Diller", items: { type: "string" } } } } },
  { key: "theme", group: "Tema", help: "Uygulamanın teması: hazır bir tema adı ya da projedeki bir .theme.json dosyası.", effect: "Önizleme ve yayın bu temayla açılır.", remove: "March'ın varsayılan teması kullanılır.",
    schema: S("Theme", "Tema", { options: { placeholder: "design/brand.theme.json" } }) },
  { key: "build", group: "Derleme", help: "Derleme ayarları: boyut bütçeleri, sayfa yolları, önceden çizim.", effect: "Bütçe aşılırsa derleme uyarır; önceden çizilen sayfalar arama motorlarına hazır gelir.", remove: "Varsayılan derleme: bütçe yok, önceden çizim yok.",
    schema: { type: "object", title: "Build", "x-tr": "Derleme", properties: {
      budget: { type: "integer", title: "JS budget", "x-tr": "JS bütçesi", minimum: 10, maximum: 2000, unit: "KB" },
      routes: S("Routes file", "Yollar dosyası", { options: { placeholder: "routes.routes.json" } }),
      prerender: { type: "boolean", title: "Prerender", "x-tr": "Önceden çiz" },
    } } },
  { key: "deploy", group: "Yayın", help: "Yayın hedefi ve adresi.", effect: "\"Yayınla\" bu hedefe gönderir.", remove: "Proje yalnız zip olarak dışa aktarılır.",
    schema: { type: "object", title: "Deploy", "x-tr": "Yayın", properties: {
      target: S("Target", "Hedef", { enum: ["static", "pages", "worker"], default: "static" }),
      url: S("Site URL", "Site adresi", { format: "uri" }),
    } } },
];
const BY_KEY = new Map(PROJECT_KEYS.map((k) => [k.key, k]));
/** A known key's description, or undefined. */
export const projectKey = (key: string): ProjectKey | undefined => BY_KEY.get(key);

/** The whole march.project.json as one schema (the form editor and any other checker read it). */
export const PROJECT_SCHEMA: EditorSchema = {
  type: "object", required: PROJECT_KEYS.filter((k) => k.required).map((k) => k.key),
  properties: Object.fromEntries(PROJECT_KEYS.map((k) => [k.key, { ...k.schema, description: k.help }])),
};
/** The key order march.project.json is written in. */
export const PROJECT_ORDER = PROJECT_KEYS.map((k) => k.key);

/** A problem of a manifest, in Turkish, with the key it is about. */
export interface ProjectProblem { key: string; message: string; level: "error" | "warning" }
/** Checks a manifest: required keys, types, formats, versions, unknown keys (Turkish messages). */
export function checkProject(m: unknown): ProjectProblem[] {
  const out: ProjectProblem[] = [];
  if (!m || typeof m !== "object" || Array.isArray(m)) return [{ key: "", message: "march.project.json bir JSON nesnesi olmalı: { \"name\": … }", level: "error" }];
  const v = m as Record<string, unknown>;
  for (const k of PROJECT_KEYS) {
    const x = v[k.key];
    if (x === undefined) { if (k.required) out.push({ key: k.key, message: `"${k.key}" zorunlu: ${k.help}`, level: "error" }); continue; }
    const want = Array.isArray(k.schema.type) ? k.schema.type[0] : k.schema.type;
    const got = Array.isArray(x) ? "array" : x === null ? "null" : typeof x;
    if (want && got !== (want === "integer" ? "number" : want)) { out.push({ key: k.key, message: `"${k.key}" ${({ string: "bir metin", array: "bir liste", object: "bir nesne", boolean: "açık/kapalı", number: "bir sayı", integer: "bir tam sayı" } as Record<string, string>)[want] ?? want} olmalı.`, level: "error" }); continue; }
    if (typeof x === "string" && k.schema.pattern && !new RegExp(k.schema.pattern).test(x)) {
      out.push({ key: k.key, message: k.key === "name" ? "Ad yalnız küçük harf, rakam ve tire içerebilir (ör. \"my-app\")." : k.key === "entry" ? "Giriş dosyası .ts, .tsx, .js ya da .jsx olmalı." : `"${k.key}" beklenen biçimde değil.`, level: "error" });
    }
    if (typeof x === "string" && k.schema.enum && !k.schema.enum.includes(x)) out.push({ key: k.key, message: `"${k.key}" şunlardan biri olmalı: ${k.schema.enum.join(", ")}.`, level: "warning" });
    if (k.key === "dependencies" && got === "object") {
      for (const [name, ver] of Object.entries(x as Record<string, unknown>)) {
        if (typeof ver !== "string" || !/^\d+\.\d+\.\d+/.test(ver)) out.push({ key: k.key, message: `"${name}" paketinin sürümü tam olmalı (ör. 1.2.3); aralık (^, ~, latest) kullanılmaz.`, level: "error" });
      }
    }
    if (k.key === "backend" && got === "object") {
      const url = (x as { url?: unknown }).url;
      if (typeof url === "string" && url && !/^https?:\/\//.test(url)) out.push({ key: "backend", message: "Sunucu adresi http:// ya da https:// ile başlamalı.", level: "error" });
      else if (typeof url === "string" && url.startsWith("http://")) out.push({ key: "backend", message: "Sunucu adresi http:// ile başlıyor: yayında https:// kullan.", level: "warning" });
    }
    if (k.key === "kits" && Array.isArray(x)) for (const f of x) if (!FEATURES.includes(String(f))) out.push({ key: k.key, message: `"${String(f)}" bilinen bir özellik değil (${FEATURES.join(", ")}).`, level: "warning" });
  }
  for (const k of Object.keys(v)) if (!BY_KEY.has(k) && k !== "$schema") out.push({ key: k, message: `"${k}" tanınmayan bir anahtar: MarchIDE onu kullanmaz (yazım hatası olabilir).`, level: "warning" });
  return out;
}
