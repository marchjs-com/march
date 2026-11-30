`contrastTheme` erişilebilirlik temasıdır: saf siyah üzerinde saf beyaz, açıkça görünen çerçeveler, doygun durum renkleri ve koyu kipte siyah üzerinde sarı bir vurgu. Yazı ve denetimler, WCAG'nin sıkı karşıtlık düzeylerini bol payla geçecek biçimde seçilmiştir.

## Ne zaman kullanılır

Görme zorluğu çeken kullanıcılar, dış mekân ve kiosk ekranları için normal temalarının yanında bir seçenek olarak sun. Dışa aktarım adı `contrastTheme`'dir çünkü `contrast` aynı modüldeki renk oranı fonksiyonudur; temanın kimliği `"contrast"`'tır.

## Nasıl çalışır

`contrastTheme`, `defineTheme` ile yapılmış bir `ThemeDef`'tir (kimlik `"contrast"`, ad "High Contrast"): renklerin, fontların ve temel köşe yarıçapının dondurulmuş açıklaması; henüz CSS değildir. Sayfaya iki yoldan ulaşır. Yerleşik temalar derleme sırasında stil dosyalarına çevrilir; uygulamada kimlikle geçersin: `march/ui`'den `setColorTheme("contrast")` o stil dosyasını yükler ve `<html>` üzerine `data-m-theme="contrast"` yazar (seçim hatırlanır). Bir derleme aracında ya da tema düzenleyicide `themeCss(contrastTheme)` aynı CSS'i metin olarak verir. Geri kalan her şey (üzerine gelme tonları, çerçeveler, yumuşak zeminler) bu renklerden `color-mix()` ile türetilir; temayı değiştirmenin kod değiştirmeden her bileşeni yeniden boyamasının nedeni budur.

Bir açık, bir koyu renk takımı vardır; koyu olan, sistem koyu kipi tercih ettiğinde ya da `data-theme="dark"` konduğunda uygulanır.

Görünümü:

- Gövde ve başlıkta Figtree (kalınlık 800), yarıçap 6 px.
- Açık kip: yazı `#000000`, soluk yazı `#333333`, çerçeve `#6B6B6B` (ince çizgi değil, görünür bir çizgi), birincil ve info `#0040C0`.
- Koyu kip: siyah sayfa, yazı `#FFFFFF`, çerçeve `#8A8A8A`, birincil ve düğme dolgusu siyah yazılı sarı `#FFD400`.
- Açık kipte durum renkleri: danger `#B00020`, success `#0A6B1F`, warn `#7A4100`.

## Örnek

```tsx
import { contrastTheme, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("contrast");

// At build time: write its CSS to a file your page links.
export const css = themeCss(contrastTheme);

// Start from it: same structure, your own accent and a new id.
export const brand = defineTheme({
  ...contrastTheme,
  id: "brand", name: "Brand",
  light: { ...contrastTheme.light, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" },
});

export const Settings = () => <ThemePicker />;
```

## Sık yapılan hatalar

- Kimlik beklenen yere tema nesnesini vermek: `setColorTheme`, `contrastTheme` değil, `"contrast"` metnini alır.
- Dışa aktarılan nesnenin alanını değiştirmek (`contrastTheme.radius = 8`): nesne dondurulmuştur. Yeni bir `defineTheme({ ...contrastTheme, id: "benim" })` içine yay; aynı kimliği kullanmak yerleşik temayla çakışır.
- Fontların kurulu olduğunu varsaymak: yığın `system-ui` ve benzerleriyle biter; font dosyası yoksa yazı bozulmaz, sistem fontuna düşer.
