`noirGold` siyah ve altındır: gölge yerine ince çerçeveli paneller, mat bir altın vurgu (`#D9B25F`) ve serifli başlıklarla her zaman koyu bir temadır. Editoryal ve pahalı bir his verir.

## Ne zaman kullanılır

Lüks, moda, finans, portfolyo ve premium ürün sayfaları. Çok küçük yarıçapı (4 px) ve ince çizgileri, eğlenceli arayüzlerden çok yazıya ve tablolara uyar.

## Nasıl çalışır

`noirGold`, `defineTheme` ile yapılmış bir `ThemeDef`'tir (kimlik `"noir-gold"`, ad "Noir Gold"): renklerin, fontların ve temel köşe yarıçapının dondurulmuş açıklaması; henüz CSS değildir. Sayfaya iki yoldan ulaşır. Yerleşik temalar derleme sırasında stil dosyalarına çevrilir; uygulamada kimlikle geçersin: `march/ui`'den `setColorTheme("noir-gold")` o stil dosyasını yükler ve `<html>` üzerine `data-m-theme="noir-gold"` yazar (seçim hatırlanır). Bir derleme aracında ya da tema düzenleyicide `themeCss(noirGold)` aynı CSS'i metin olarak verir. Geri kalan her şey (üzerine gelme tonları, çerçeveler, yumuşak zeminler) bu renklerden `color-mix()` ile türetilir; temayı değiştirmenin kod değiştirmeden her bileşeni yeniden boyamasının nedeni budur.

Görünümü:

- `style` ayarı: `surface: "outlined"` (paneller güçlü çerçeve rengini alır, gölge yok), `shadow: "none"` (gölge basamakları kaldırılır), `glow: 0.18` (belli belirsiz altın halka), `tracking: 0.01` (hafif geniş başlıklar), `iconStroke: 1.25` (ince çizgili ikonlar).
- Gövde Inter, başlıklar serifli bir yığın (Iowan Old Style, Palatino, Georgia), kalınlık 600.
- Dolu altın düğmeler `#C9A24B` üzerinde daha iyi okunan siyah ya da beyaz yazı alır; logo işareti koyudur (`onMark`).

## Örnek

```tsx
import { noirGold, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("noir-gold");

// At build time: write its CSS to a file your page links.
export const css = themeCss(noirGold);

// Start from it: same structure, your own accent and a new id.
const c = { ...noirGold.dark, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" };
export const brand = defineTheme({ ...noirGold, id: "brand", name: "Brand", light: c, dark: c });

export const Settings = () => <ThemePicker />;
```

## Sık yapılan hatalar

- Kimlik beklenen yere tema nesnesini vermek: `setColorTheme`, `noirGold` değil, `"noir-gold"` metnini alır.
- Dışa aktarılan nesnenin alanını değiştirmek (`noirGold.radius = 8`): nesne dondurulmuştur. Yeni bir `defineTheme({ ...noirGold, id: "benim" })` içine yay; aynı kimliği kullanmak yerleşik temayla çakışır.
- Açık kip beklemek: `noirGold` `alwaysDark`'tır; `light` renkleri kullanılmaz ve `ThemeToggle` onu açık yapamaz.
- Fontların kurulu olduğunu varsaymak: yığın `system-ui` ve benzerleriyle biter; font dosyası yoksa yazı bozulmaz, sistem fontuna düşer.
