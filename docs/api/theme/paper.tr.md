`paper` editoryaldır: sıcak kâğıt tonlu sayfa, serifli başlıklar, küçük 2 px köşeler ve basılı sayfa gibi gölgesiz, çerçeveli paneller. Koyu kip loş bir sepyadır.

## Ne zaman kullanılır

Blog, dergi, dokümantasyon, bilgi tabanı; insanların uzun süre okuduğu her şey. Markdown ya da uzun içerik bileşenleriyle birlikte kullan.

## Nasıl çalışır

`paper`, `defineTheme` ile yapılmış bir `ThemeDef`'tir (kimlik `"paper"`, ad "Paper"): renklerin, fontların ve temel köşe yarıçapının dondurulmuş açıklaması; henüz CSS değildir. Sayfaya iki yoldan ulaşır. Yerleşik temalar derleme sırasında stil dosyalarına çevrilir; uygulamada kimlikle geçersin: `march/ui`'den `setColorTheme("paper")` o stil dosyasını yükler ve `<html>` üzerine `data-m-theme="paper"` yazar (seçim hatırlanır). Bir derleme aracında ya da tema düzenleyicide `themeCss(paper)` aynı CSS'i metin olarak verir. Geri kalan her şey (üzerine gelme tonları, çerçeveler, yumuşak zeminler) bu renklerden `color-mix()` ile türetilir; temayı değiştirmenin kod değiştirmeden her bileşeni yeniden boyamasının nedeni budur.

Bir açık, bir koyu renk takımı vardır; koyu olan, sistem koyu kipi tercih ettiğinde ya da `data-theme="dark"` konduğunda uygulanır.

Görünümü:

- `style` ayarı: `surface: "outlined"` (paneller güçlü çerçeve rengini alır, gölge yok), `shadow: "none"`, `tracking: -0.005`.
- Gövde Inter; başlıklar serifli bir yığın (Iowan Old Style, Palatino, Georgia), kalınlık 600.
- Açık kip: sayfa `#F6F1E7`, kartlar `#FBF8F1`, tuğla kırmızısı vurgu `#8C2F1B`, mürekkep siyahı düğme. Koyu kip: sepya sayfa `#171512`, vurgu `#E08A6F`.

## Örnek

```tsx
import { paper, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("paper");

// At build time: write its CSS to a file your page links.
export const css = themeCss(paper);

// Start from it: same structure, your own accent and a new id.
export const brand = defineTheme({
  ...paper,
  id: "brand", name: "Brand",
  light: { ...paper.light, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" },
});

export const Settings = () => <ThemePicker />;
```

## Sık yapılan hatalar

- Kimlik beklenen yere tema nesnesini vermek: `setColorTheme`, `paper` değil, `"paper"` metnini alır.
- Dışa aktarılan nesnenin alanını değiştirmek (`paper.radius = 8`): nesne dondurulmuştur. Yeni bir `defineTheme({ ...paper, id: "benim" })` içine yay; aynı kimliği kullanmak yerleşik temayla çakışır.
- Fontların kurulu olduğunu varsaymak: yığın `system-ui` ve benzerleriyle biter; font dosyası yoksa yazı bozulmaz, sistem fontuna düşer.
