`candy` oyunbaz bir pastel temadır: allık pembesi sayfa, yumuşak parıltılı pembe-mor gradyan düğmeler, çok yuvarlak 22 px köşeler ve kalın ikonlar. Açık ve koyu (erik rengi) kipi vardır.

## Ne zaman kullanılır

Çocuk ve aile ürünleri, yaratıcı ve sosyal uygulamalar, karşılama ekranları; arkadaş canlısı ve eğlenceli hissettirmesi gereken her şey.

## Nasıl çalışır

`candy`, `defineTheme` ile yapılmış bir `ThemeDef`'tir (kimlik `"candy"`, ad "Candy"): renklerin, fontların ve temel köşe yarıçapının dondurulmuş açıklaması; henüz CSS değildir. Sayfaya iki yoldan ulaşır. Yerleşik temalar derleme sırasında stil dosyalarına çevrilir; uygulamada kimlikle geçersin: `march/ui`'den `setColorTheme("candy")` o stil dosyasını yükler ve `<html>` üzerine `data-m-theme="candy"` yazar (seçim hatırlanır). Bir derleme aracında ya da tema düzenleyicide `themeCss(candy)` aynı CSS'i metin olarak verir. Geri kalan her şey (üzerine gelme tonları, çerçeveler, yumuşak zeminler) bu renklerden `color-mix()` ile türetilir; temayı değiştirmenin kod değiştirmeden her bileşeni yeniden boyamasının nedeni budur.

Bir açık, bir koyu renk takımı vardır; koyu olan, sistem koyu kipi tercih ettiğinde ya da `data-theme="dark"` konduğunda uygulanır.

Görünümü:

- `style` ayarı: `accent: "gradient"` (birincil düğmeler `solid` renginden `special` rengine, açık kipte mor `#7C5CFF`'e akar), `glow: 0.25` (dolu düğmelerin altında yumuşak renkli hale, panellerde belli belirsiz halka), `tracking: -0.02`, `iconStroke: 2` (daha kalın çizgili ikonlar).
- `multicolor: true`: ilerleme, dönen gösterge ve iskeletler ilk dört kategori rengini (pembe, mor, gök mavisi, sarı) kullanır.
- Başlık kalınlığı 800, yarıçap 22 px; açık kipte vurgu `#C92F90`.

## Örnek

```tsx
import { candy, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("candy");

// At build time: write its CSS to a file your page links.
export const css = themeCss(candy);

// Start from it: same structure, your own accent and a new id.
export const brand = defineTheme({
  ...candy,
  id: "brand", name: "Brand",
  light: { ...candy.light, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" },
});

export const Settings = () => <ThemePicker />;
```

## Sık yapılan hatalar

- Kimlik beklenen yere tema nesnesini vermek: `setColorTheme`, `candy` değil, `"candy"` metnini alır.
- Dışa aktarılan nesnenin alanını değiştirmek (`candy.radius = 8`): nesne dondurulmuştur. Yeni bir `defineTheme({ ...candy, id: "benim" })` içine yay; aynı kimliği kullanmak yerleşik temayla çakışır.
- Fontların kurulu olduğunu varsaymak: yığın `system-ui` ve benzerleriyle biter; font dosyası yoksa yazı bozulmaz, sistem fontuna düşer.
