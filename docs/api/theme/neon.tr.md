`neon` bir gece kulübü temasıdır: derin mor-siyah bir sayfa üzerinde sıcak macenta, elektrik moru ve camgöbeği vurgular. Her zaman koyudur ve bilerek biraz gürültülüdür.

## Ne zaman kullanılır

Oyun, müzik, etkinlik, yaratıcı araç ve enerji isteyen açılış sayfaları. Yoğun, yazı ağırlıklı iş ekranlarında kaçın: doygun vurgular orada gözü yorar.

## Nasıl çalışır

`neon`, `defineTheme` ile yapılmış bir `ThemeDef`'tir (kimlik `"neon"`, ad "Neon"): renklerin, fontların ve temel köşe yarıçapının dondurulmuş açıklaması; henüz CSS değildir. Sayfaya iki yoldan ulaşır. Yerleşik temalar derleme sırasında stil dosyalarına çevrilir; uygulamada kimlikle geçersin: `march/ui`'den `setColorTheme("neon")` o stil dosyasını yükler ve `<html>` üzerine `data-m-theme="neon"` yazar (seçim hatırlanır). Bir derleme aracında ya da tema düzenleyicide `themeCss(neon)` aynı CSS'i metin olarak verir. Geri kalan her şey (üzerine gelme tonları, çerçeveler, yumuşak zeminler) bu renklerden `color-mix()` ile türetilir; temayı değiştirmenin kod değiştirmeden her bileşeni yeniden boyamasının nedeni budur.

Görünümü:

- `alwaysDark: true`; `light` bloğunu CSS kullanmaz.
- Sayfa `#0B0A1A`, kartlar `#16142D`, birincil `#F57AD6`, düğme dolgusu `#C21E9C`; success nane yeşili `#5CF2A6`, warn sarı `#FFD84A`.
- Başlık kalınlığı 800 (Bricolage Grotesque), gövde Figtree, yarıçap 12 px.
- Giriş sayfası arka plan ışıkları macenta, mor, camgöbeği ve sarıdır.

## Örnek

```tsx
import { neon, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("neon");

// At build time: write its CSS to a file your page links.
export const css = themeCss(neon);

// Start from it: same structure, your own accent and a new id.
const c = { ...neon.dark, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" };
export const brand = defineTheme({ ...neon, id: "brand", name: "Brand", light: c, dark: c });

export const Settings = () => <ThemePicker />;
```

## Sık yapılan hatalar

- Kimlik beklenen yere tema nesnesini vermek: `setColorTheme`, `neon` değil, `"neon"` metnini alır.
- Dışa aktarılan nesnenin alanını değiştirmek (`neon.radius = 8`): nesne dondurulmuştur. Yeni bir `defineTheme({ ...neon, id: "benim" })` içine yay; aynı kimliği kullanmak yerleşik temayla çakışır.
- Açık kip beklemek: `neon` `alwaysDark`'tır; `light` renkleri kullanılmaz ve `ThemeToggle` onu açık yapamaz.
- Fontların kurulu olduğunu varsaymak: yığın `system-ui` ve benzerleriyle biter; font dosyası yoksa yazı bozulmaz, sistem fontuna düşer.
