// The 81 provinces (il) of Türkiye in plate-code order: PROVINCE_NAMES[plate - 1]. Small and synchronous; the districts
// (ilçe) are in data.ts, loaded with import() on first use.
import { fold } from "../../../core/text.ts";

/** Official names of the 81 provinces, index = plate code - 1 (01 Adana … 81 Düzce). */
export const PROVINCE_NAMES: readonly string[] = [
  "Adana", "Adıyaman", "Afyonkarahisar", "Ağrı", "Amasya", "Ankara", "Antalya", "Artvin", "Aydın", "Balıkesir",
  "Bilecik", "Bingöl", "Bitlis", "Bolu", "Burdur", "Bursa", "Çanakkale", "Çankırı", "Çorum", "Denizli",
  "Diyarbakır", "Edirne", "Elazığ", "Erzincan", "Erzurum", "Eskişehir", "Gaziantep", "Giresun", "Gümüşhane", "Hakkari",
  "Hatay", "Isparta", "Mersin", "İstanbul", "İzmir", "Kars", "Kastamonu", "Kayseri", "Kırklareli", "Kırşehir",
  "Kocaeli", "Konya", "Kütahya", "Malatya", "Manisa", "Kahramanmaraş", "Mardin", "Muğla", "Muş", "Nevşehir",
  "Niğde", "Ordu", "Rize", "Sakarya", "Samsun", "Siirt", "Sinop", "Sivas", "Tekirdağ", "Tokat",
  "Trabzon", "Tunceli", "Şanlıurfa", "Uşak", "Van", "Yozgat", "Zonguldak", "Aksaray", "Bayburt", "Karaman",
  "Kırıkkale", "Batman", "Şırnak", "Bartın", "Ardahan", "Iğdır", "Yalova", "Karabük", "Kilis", "Osmaniye",
  "Düzce",
];

/** A province: its official name and plate code (1–81). */
export interface Province { name: string; plate: number }

let list: Province[] | null = null;
/** The 81 provinces in Turkish alphabetical order, each with its plate code. @tr Türkçe abece sırasıyla 81 il, plaka koduyla. */
export function provinces(): readonly Province[] {
  if (!list) {
    const c = new Intl.Collator("tr", { sensitivity: "base" });
    list = PROVINCE_NAMES.map((name, i) => ({ name, plate: i + 1 })).sort((a, b) => c.compare(a.name, b.name));
  }
  return list;
}

/** "06" for a plate code (two digits). */
export const plateText = (plate: number): string => String(plate).padStart(2, "0");

/** The plate code of a province (Turkish-aware: "istanbul", "İSTANBUL", "Istanbul" → 34), or null. */
export function plateOf(il: string | null | undefined): number | null {
  if (!il) return null;
  const f = fold(il.trim());
  const i = PROVINCE_NAMES.findIndex((n) => fold(n) === f);
  return i < 0 ? null : i + 1;
}

/** The province of a plate code (6, "06" → "Ankara"), or null. */
export function provinceByPlate(plate: number | string | null | undefined): string | null {
  const n = typeof plate === "string" ? Number.parseInt(plate, 10) : plate;
  return n != null && Number.isInteger(n) && n >= 1 && n <= 81 ? (PROVINCE_NAMES[n - 1] as string) : null;
}
