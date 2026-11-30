`minimal` yalnızca siyah ve beyazdır: Inter yazısı, ince çizgiler, küçük köşeler ve düz yazı rengi olan bir vurgu. Renk yalnızca anlam taşıdığı yerde görünür (hata, başarı, grafik).

## Ne zaman kullanılır

İçeriğin arayüz olduğu araçlar, dokümantasyon ve editörler; ya da kendi marka rengini `m:color` ile getireceğin ve temanın rekabet etmesini istemediğin durumlar.

## Nasıl çalışır

`minimal`, `defineTheme` ile yapılmış bir `ThemeDef`'tir (kimlik `"minimal"`, ad "Minimal"): renklerin, fontların ve temel köşe yarıçapının dondurulmuş açıklaması; henüz CSS değildir. Sayfaya iki yoldan ulaşır. Yerleşik temalar derleme sırasında stil dosyalarına çevrilir; uygulamada kimlikle geçersin: `march/ui`'den `setColorTheme("minimal")` o stil dosyasını yükler ve `<html>` üzerine `data-m-theme="minimal"` yazar (seçim hatırlanır). Bir derleme aracında ya da tema düzenleyicide `themeCss(minimal)` aynı CSS'i metin olarak verir. Geri kalan her şey (üzerine gelme tonları, çerçeveler, yumuşak zeminler) bu renklerden `color-mix()` ile türetilir; temayı değiştirmenin kod değiştirmeden her bileşeni yeniden boyamasının nedeni budur.

Bir açık, bir koyu renk takımı vardır; koyu olan, sistem koyu kipi tercih ettiğinde ya da `data-theme="dark"` konduğunda uygulanır.

Görünümü:

- Font Inter (başlık kalınlığı 650), yarıçap 8 px.
- Açık kipte `primary` ve `solid` `#111111`'dir: birincil düğme beyaz yazılı siyahtır. Koyu kipte `#F2F2F2` olur, yazısı koyudur (`onSolid`), logo işareti de koyudur (`onMark`).
- Kategori paleti griyle başlar, sonra mavi, pembe, kehribar, yeşil, mor gelir.

## Örnek

```tsx
import { minimal, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("minimal");

// At build time: write its CSS to a file your page links.
export const css = themeCss(minimal);

// Start from it: same structure, your own accent and a new id.
export const brand = defineTheme({
  ...minimal,
  id: "brand", name: "Brand",
  light: { ...minimal.light, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" },
});

export const Settings = () => <ThemePicker />;
```

## Sık yapılan hatalar

- Kimlik beklenen yere tema nesnesini vermek: `setColorTheme`, `minimal` değil, `"minimal"` metnini alır.
- Dışa aktarılan nesnenin alanını değiştirmek (`minimal.radius = 8`): nesne dondurulmuştur. Yeni bir `defineTheme({ ...minimal, id: "benim" })` içine yay; aynı kimliği kullanmak yerleşik temayla çakışır.
- Fontların kurulu olduğunu varsaymak: yığın `system-ui` ve benzerleriyle biter; font dosyası yoksa yazı bozulmaz, sistem fontuna düşer.
