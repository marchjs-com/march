// What the UI designer knows about a component: its palette entry (name, Turkish name, category, the code dropped on
// the canvas, the module it is imported from) and its props, read from the same tables as the API reference and the
// Options panels (each component's docs.md "Props" table: names, type, default, description). One source of truth:
// a new component, or a new prop, appears in the palette and the inspector by itself.

/** A palette entry. */
export interface PaletteItem {
  /** The export name (`Button`) — or a section's id (`hero-product`). */
  name: string;
  /** What people read in the palette (`Düğme`); the export name is shown under it. */
  title?: string;
  /** The category's id (`actions`, `layout`, `landing`…) and its title. */
  category: string;
  categoryTitle?: string;
  /** One line under the name / in the tooltip. */
  summary?: string;
  /** The module it is imported from (`march/ui`, `march/landing`). */
  from: string;
  /** The code dropped (`<Button>Kaydet</Button>`); default `<Name />`. */
  code?: string;
  /** Extra imports the code needs ({ "march/icons": ["arrowRight"] }). */
  imports?: Readonly<Record<string, readonly string[]>>;
  /** Children can be dropped into it (Stack, Grid, Card…). */
  container?: boolean;
  /** Search words. */
  keywords?: string;
  /** A section of a page (a landing block with content), shown under "Bölümler". */
  section?: boolean;
  /** The API page (`/api#march/ui#Button`). */
  href?: string;
}

/** A prop as the inspector edits it. */
export interface PropInfo {
  name: string;
  kind: "boolean" | "number" | "string" | "enum" | "node" | "function" | "icon" | "color" | "other";
  options?: readonly string[];
  default?: string;
  doc?: string;
  /** For `kind: "other"`: the type as written in the table. */
  type?: string;
}

const strip = (s: string): string => s.replace(/`/g, "").trim();

/**
 * Reads a docs.md Props table's rows (`[names, type, default, description]`, as the site's comp/<category>.json has
 * them): "`before`, `after`" are two props; "`horizontal` `vertical`" is a choice; "boolean / node" or a function type
 * is edited as code.
 */
export function propsFromTable(rows: readonly (readonly string[])[]): PropInfo[] {
  const out: PropInfo[] = [];
  for (const r of rows) {
    const [names = "", type = "", def = "", doc = ""] = r;
    const t = type.trim();
    const choices = [...t.matchAll(/`([^`]+)`/g)].map((m) => m[1]!);
    let kind: PropInfo["kind"];
    let options: string[] | undefined;
    if (/^boolean$/i.test(t)) kind = "boolean";
    else if (/^(number|integer|int)(\s*\/\s*accessor)?$/i.test(t)) kind = "number";
    else if (/^(string|text)(\s*\/\s*accessor)?$/i.test(t)) kind = "string";
    else if (choices.length > 1 && t.replace(/`[^`]+`/g, "").replace(/[\s/|,]/g, "") === "") {
      kind = "enum"; options = choices.map((c) => c.replace(/^["']|["']$/g, ""));
    } else if (/=>|^`?\(/.test(t) || /^function$/i.test(t)) kind = "function";
    else if (/^(node|children|jsx)$/i.test(strip(t))) kind = "node";
    else if (/icon/i.test(t) && !/\//.test(t)) kind = "icon";
    else if (/^color$/i.test(strip(t))) kind = "color";
    else kind = "other";
    for (const raw of names.split(",")) {
      const name = strip(raw).replace(/\?$/, "");
      if (!/^[A-Za-z_$][\w$]*$/.test(name)) continue;
      out.push({ name, kind: name.startsWith("on") && kind === "other" ? "function" : kind, ...(options ? { options } : {}),
        ...(def && def !== "—" ? { default: strip(def) } : {}), ...(doc ? { doc } : {}), ...(kind === "other" ? { type: strip(t) } : {}) });
    }
  }
  return out;
}

/** The code a palette item drops. */
export const codeOfItem = (it: PaletteItem): string => it.code ?? `<${it.name} />`;
/** The imports a palette item needs: its own name from its module, plus its extra imports. */
export function importsOfItem(it: PaletteItem): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const code = codeOfItem(it);
  // every capitalised tag of the code that the module gives (a section may use several: SiteSection + FeatureGrid)
  const tags = [...new Set([...code.matchAll(/<([A-Z][\w$]*)/g)].map((m) => m[1]!))];
  out[it.from] = tags.length ? tags : [it.name];
  for (const [k, v] of Object.entries(it.imports ?? {})) out[k] = [...new Set([...(out[k] ?? []), ...v])];
  return out;
}
/** Search over a palette: every word must match the name, the title, the category or the keywords. */
export function searchPalette(items: readonly PaletteItem[], query: string): PaletteItem[] {
  const words = query.toLocaleLowerCase("tr").split(/\s+/).filter(Boolean);
  if (!words.length) return [...items];
  return items.filter((it) => {
    const hay = `${it.name} ${it.title ?? ""} ${it.categoryTitle ?? it.category} ${it.keywords ?? ""} ${it.summary ?? ""}`.toLocaleLowerCase("tr");
    return words.every((w) => hay.includes(w));
  });
}
// elements known to hold children
const HTML_CONTAINERS = new Set(["div", "section", "main", "header", "footer", "nav", "article", "aside", "ul", "ol", "li", "form", "fieldset", "label", "p", "span", "h1", "h2", "h3", "h4", "h5", "h6", "figure", "details", "summary", "table", "tbody", "thead", "tr", "td", "th"]);
/** Whether an element can hold children: an HTML container, or a component flagged `container` in the palette. */
export const isContainerTag = (name: string, palette?: readonly PaletteItem[]): boolean =>
  !name || HTML_CONTAINERS.has(name) || !!palette?.some((p) => p.name === name && p.container);
