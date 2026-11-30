`graphite`, masaüstü tarzı uygulamalar için nötr gri bir temadır: sistem fontu, küçük 5 px köşeler, sıkı boşluklar ve ince ikonlar; böylece ekrana çok bilgi sığar. Açık ve koyu kipi vardır.

## Ne zaman kullanılır

Ayar pencereleri, dosya yöneticileri, editörler, Electron ya da Tauri kabukları: web sitesi değil, işletim sisteminin parçası gibi hissettirmesi gereken her şey.

## Nasıl çalışır

`graphite`, `defineTheme` ile yapılmış bir `ThemeDef`'tir (kimlik `"graphite"`, ad "Graphite"): renklerin, fontların ve temel köşe yarıçapının dondurulmuş açıklaması; henüz CSS değildir. Sayfaya iki yoldan ulaşır. Yerleşik temalar derleme sırasında stil dosyalarına çevrilir; uygulamada kimlikle geçersin: `march/ui`'den `setColorTheme("graphite")` o stil dosyasını yükler ve `<html>` üzerine `data-m-theme="graphite"` yazar (seçim hatırlanır). Bir derleme aracında ya da tema düzenleyicide `themeCss(graphite)` aynı CSS'i metin olarak verir. Geri kalan her şey (üzerine gelme tonları, çerçeveler, yumuşak zeminler) bu renklerden `color-mix()` ile türetilir; temayı değiştirmenin kod değiştirmeden her bileşeni yeniden boyamasının nedeni budur.

Bir açık, bir koyu renk takımı vardır; koyu olan, sistem koyu kipi tercih ettiğinde ya da `data-theme="dark"` konduğunda uygulanır.

Görünümü:

- Fontlar: gövde ve başlıkta `"Segoe UI Variable Text", "Segoe UI", system-ui` (kalınlık 600).
- `style` ayarı: `density: "compact"` (boşluklar ve denetim yükseklikleri 0,875 ile çarpılır: denetimler yaklaşık 31,5 px), `iconStroke: 1.5`, `tracking: 0` (harf aralığı değişmez).
- Birincil mavi açık kipte `#0A5FB4`, koyu kipte `#6CC8FA`; durum renkleri Fluent tarzıdır (kırmızı `#C42B1C`, yeşil `#0F7B0F`).

## Örnek

```tsx
import { graphite, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("graphite");

// At build time: write its CSS to a file your page links.
export const css = themeCss(graphite);

// Start from it: same structure, your own accent and a new id.
export const brand = defineTheme({
  ...graphite,
  id: "brand", name: "Brand",
  light: { ...graphite.light, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" },
});

export const Settings = () => <ThemePicker />;
```

## Sık yapılan hatalar

- Kimlik beklenen yere tema nesnesini vermek: `setColorTheme`, `graphite` değil, `"graphite"` metnini alır.
- Dışa aktarılan nesnenin alanını değiştirmek (`graphite.radius = 8`): nesne dondurulmuştur. Yeni bir `defineTheme({ ...graphite, id: "benim" })` içine yay; aynı kimliği kullanmak yerleşik temayla çakışır.
- Fontların kurulu olduğunu varsaymak: yığın `system-ui` ve benzerleriyle biter; font dosyası yoksa yazı bozulmaz, sistem fontuna düşer.
