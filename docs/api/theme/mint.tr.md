`mint` ferah ve yumuşaktır: soluk yeşilimsi beyaz sayfa, derin yeşil vurgu, büyük 18 px köşeler, yükselen kartlar ve ferah boşluklar. Koyu kip koyu bir orman yeşilidir.

## Ne zaman kullanılır

Sağlık, iyi oluş, bireysel finans, sürdürülebilirlik, karşılama akışları: yoğunluktan çok sakinliğin ve güvenin önemli olduğu yerler.

## Nasıl çalışır

`mint`, `defineTheme` ile yapılmış bir `ThemeDef`'tir (kimlik `"mint"`, ad "Mint"): renklerin, fontların ve temel köşe yarıçapının dondurulmuş açıklaması; henüz CSS değildir. Sayfaya iki yoldan ulaşır. Yerleşik temalar derleme sırasında stil dosyalarına çevrilir; uygulamada kimlikle geçersin: `march/ui`'den `setColorTheme("mint")` o stil dosyasını yükler ve `<html>` üzerine `data-m-theme="mint"` yazar (seçim hatırlanır). Bir derleme aracında ya da tema düzenleyicide `themeCss(mint)` aynı CSS'i metin olarak verir. Geri kalan her şey (üzerine gelme tonları, çerçeveler, yumuşak zeminler) bu renklerden `color-mix()` ile türetilir; temayı değiştirmenin kod değiştirmeden her bileşeni yeniden boyamasının nedeni budur.

Bir açık, bir koyu renk takımı vardır; koyu olan, sistem koyu kipi tercih ettiğinde ya da `data-theme="dark"` konduğunda uygulanır.

Görünümü:

- `style` ayarı: `surface: "raised"` (çerçeve yerine gölge) ve `density: "comfortable"` (boşluklar ve denetim yükseklikleri 1,125 ile çarpılır).
- Açık kip: vurgu ve düğme dolgusu beyaz yazılı `#0B7A5E`; koyu kip: vurgu `#4FD6AE`, düğme `#2FBF95` (yazı koyu, otomatik seçilir).
- Font Figtree, başlıklar Bricolage Grotesque 700.

## Örnek

```tsx
import { mint, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("mint");

// At build time: write its CSS to a file your page links.
export const css = themeCss(mint);

// Start from it: same structure, your own accent and a new id.
export const brand = defineTheme({
  ...mint,
  id: "brand", name: "Brand",
  light: { ...mint.light, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" },
});

export const Settings = () => <ThemePicker />;
```

## Sık yapılan hatalar

- Kimlik beklenen yere tema nesnesini vermek: `setColorTheme`, `mint` değil, `"mint"` metnini alır.
- Dışa aktarılan nesnenin alanını değiştirmek (`mint.radius = 8`): nesne dondurulmuştur. Yeni bir `defineTheme({ ...mint, id: "benim" })` içine yay; aynı kimliği kullanmak yerleşik temayla çakışır.
- Fontların kurulu olduğunu varsaymak: yığın `system-ui` ve benzerleriyle biter; font dosyası yoksa yazı bozulmaz, sistem fontuna düşer.
