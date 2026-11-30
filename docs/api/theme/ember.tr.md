`ember` sıcak ve cana yakındır: kömür kahvesi yüzeyler, turuncu vurgu, büyük yuvarlak köşeler (18 px), gölgeyle yükselen kartlar ve ferah boşluklar. Her zaman koyu.

## Ne zaman kullanılır

Tüketici uygulamaları, topluluk ve yemek ürünleri, teknik olmayan kullanıcılar için paneller: koyu temanın teknik değil, sıcak hissettirmesi gereken yerler.

## Nasıl çalışır

`ember`, `defineTheme` ile yapılmış bir `ThemeDef`'tir (kimlik `"ember"`, ad "Ember"): renklerin, fontların ve temel köşe yarıçapının dondurulmuş açıklaması; henüz CSS değildir. Sayfaya iki yoldan ulaşır. Yerleşik temalar derleme sırasında stil dosyalarına çevrilir; uygulamada kimlikle geçersin: `march/ui`'den `setColorTheme("ember")` o stil dosyasını yükler ve `<html>` üzerine `data-m-theme="ember"` yazar (seçim hatırlanır). Bir derleme aracında ya da tema düzenleyicide `themeCss(ember)` aynı CSS'i metin olarak verir. Geri kalan her şey (üzerine gelme tonları, çerçeveler, yumuşak zeminler) bu renklerden `color-mix()` ile türetilir; temayı değiştirmenin kod değiştirmeden her bileşeni yeniden boyamasının nedeni budur.

Görünümü:

- `style` ayarı: `surface: "raised"` (paneller çerçeve yerine gölgeyle ayrılır; yalnızca koyu kipte belli belirsiz bir çerçeve) ve `density: "comfortable"`: boşluklar ve denetim yükseklikleri 1,125 ile çarpılır (denetimler 36 yerine yaklaşık 40 px).
- Birincil `#FF8A3D`, düğme dolgusu `#BF4E0E` (beyaz yazı), special kehribar `#FFC857`.
- Başlık kalınlığı 800, gövde Figtree, başlıklar Bricolage Grotesque.

## Örnek

```tsx
import { ember, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("ember");

// At build time: write its CSS to a file your page links.
export const css = themeCss(ember);

// Start from it: same structure, your own accent and a new id.
const c = { ...ember.dark, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" };
export const brand = defineTheme({ ...ember, id: "brand", name: "Brand", light: c, dark: c });

export const Settings = () => <ThemePicker />;
```

## Sık yapılan hatalar

- Kimlik beklenen yere tema nesnesini vermek: `setColorTheme`, `ember` değil, `"ember"` metnini alır.
- Dışa aktarılan nesnenin alanını değiştirmek (`ember.radius = 8`): nesne dondurulmuştur. Yeni bir `defineTheme({ ...ember, id: "benim" })` içine yay; aynı kimliği kullanmak yerleşik temayla çakışır.
- Açık kip beklemek: `ember` `alwaysDark`'tır; `light` renkleri kullanılmaz ve `ThemeToggle` onu açık yapamaz.
- Fontların kurulu olduğunu varsaymak: yığın `system-ui` ve benzerleriyle biter; font dosyası yoksa yazı bozulmaz, sistem fontuna düşer.
