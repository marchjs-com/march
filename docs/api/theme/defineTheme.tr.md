`defineTheme(def)`, bir tema tanımını denetler ve dondurulmuş olarak döndürür. Tema düz veridir: fontlar, temel köşe yarıçapı ve iki renk takımı (`light` ve `dark`). Yerleşik ya da senin yazdığın her tema bu kapıdan geçer; bu yüzden hata, bozuk bir sayfa olarak değil, tanım anında açık bir iletiyle ortaya çıkar.

## Ne zaman kullanılır

- Kendi marka renklerini istediğinde: bir `ThemeDef` yaz, `defineTheme` ile sar, `themeCss` ile CSS'e çevir, `march/ui`'nin `registerThemes` / `setColorTheme`'i ile sun.
- Yerleşik bir temanın varyasyonu için: `defineTheme({ ...hadi, id: "benim", radius: 8 })`.
- Yerleşik bir temayı *kullanmak* için gerekmez: onlar tanımlıdır; `setColorTheme("aurora")` yeter.

## Nasıl çalışır

`id` `/^[a-z][a-z0-9-]*$/` ile eşleşmezse `March: theme id "…" must be kebab-case.` hatası fırlatır; `light` ya da `dark` tam 8 `cat` ve 4 `glow` rengine sahip değilse de fırlatır. Sonra `Object.freeze({ ...def, swatches })` döndürür: sığ dondurulmuş bir kopya; üst düzey alana atama başarısız olur, iç içe renk nesneleri dondurulmaz. `swatches` (tema seçicide görünen noktalar) verilmediyse temanın görüldüğü renk takımının `solid`, `primary` ve ilk üç `cat` rengi kullanılır: `light`, ya da `alwaysDark` bir temada `dark` (açık renkleri sayfaya hiç ulaşmaz).

Tanım alanları: `id` ve `name`; `font` ve `display` (font yığınları; yedek olarak sistem yığını eklenir); `displayWeight` (varsayılan 700); `radius` (px; kartlar yaklaşık 1,4 katı, pencereler yaklaşık 1,9 katı); `light` / `dark` (`ThemeColors`: `bg`, `surface`, `text`, `muted`, `border`, `primary`, `solid`, `onSolid`, durum renkleri, `cat`, `glow`, `mark`, `stage`, isteğe bağlı `raised`, `special`, `brand`); `alwaysDark`; `multicolor`; `tokens` (ek `--m-<ad>` değişkenleri); `style` (yüzey türü, parıltı, gölge, gradyan vurgu, harf aralığı, ikon kalınlığı, yoğunluk, çizgi kalınlığı).

## Örnek

```ts
import { defineTheme, themeCss } from "march/theme";

const colors = {
  bg: "#F4F7F5", surface: "#FFFFFF", text: "#12261E", muted: "#52665D", border: "#D5E0DA",
  primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF",
  danger: "#C0392B", success: "#1E8449", warn: "#9A6200", info: "#1F6FB2",
  cat: ["#0B6E4F", "#1F6FB2", "#C98A00", "#B03A6F", "#6B52AE", "#138D90", "#52665D", "#C0592B"],
  mark: "#0B6E4F", stage: "#0A1712",
  glow: ["rgb(11 110 79 / .6)", "rgb(31 111 178 / .5)", "rgb(201 138 0 / .4)", "rgb(176 58 111 / .4)"],
};
export const forest = defineTheme({
  id: "forest", name: "Forest", font: "Figtree", display: "Figtree", radius: 10,
  light: colors,
  dark: { ...colors, bg: "#0C1713", surface: "#12211B", text: "#E4F1EA", muted: "#9DB5A9", border: "#244035", primary: "#4FD1A0", solid: "#2FA77D" },
});
export const css = themeCss(forest); // write this to forest.css at build time
```

## Sık yapılan hatalar

- Büyük harfli ya da boşluklu kimlik (`"My Theme"`) ya da 7 `cat` rengi: hata fırlatır.
- Yerleşik bir kimliği yeniden kullanmak: senin CSS'in ile yerleşik olan aynı `data-m-theme` için çatışır.
- `muted` ya da `primary`'yi çok soluk bırakmak: `surface` üzerinde 4,5:1'e ulaşmalıdırlar (`contrast` ile denetle).
