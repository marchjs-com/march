`indigo`, net bir SaaS panel görünümüdür: beyaza yakın sayfa, sıkı Inter yazısı ve kendinden emin tek bir indigo vurgu (`#4F46E5`). Koyu kip, daha açık bir hanımeli moru vurguyla nötr, siyaha yakın bir zemindir.

## Ne zaman kullanılır

Tanıdık ve profesyonel görünmesi gereken yönetim panelleri, analitik ve B2B araçlar. Daha da sessiz, siyah-beyaz bir görünüm için `minimal`.

## Nasıl çalışır

`indigo`, `defineTheme` ile yapılmış bir `ThemeDef`'tir (kimlik `"indigo"`, ad "Indigo"): renklerin, fontların ve temel köşe yarıçapının dondurulmuş açıklaması; henüz CSS değildir. Sayfaya iki yoldan ulaşır. Yerleşik temalar derleme sırasında stil dosyalarına çevrilir; uygulamada kimlikle geçersin: `march/ui`'den `setColorTheme("indigo")` o stil dosyasını yükler ve `<html>` üzerine `data-m-theme="indigo"` yazar (seçim hatırlanır). Bir derleme aracında ya da tema düzenleyicide `themeCss(indigo)` aynı CSS'i metin olarak verir. Geri kalan her şey (üzerine gelme tonları, çerçeveler, yumuşak zeminler) bu renklerden `color-mix()` ile türetilir; temayı değiştirmenin kod değiştirmeden her bileşeni yeniden boyamasının nedeni budur.

Bir açık, bir koyu renk takımı vardır; koyu olan, sistem koyu kipi tercih ettiğinde ya da `data-theme="dark"` konduğunda uygulanır.

Görünümü:

- Gövde ve başlıkta Inter (kalınlık 680), yarıçap 8 px.
- Açık kipte birincil ve düğme dolgusu `#4F46E5`; koyu kipte birincil `#8F93FB`, düğme `#5B55EA`.
- Kategori renkleri indigo, turkuaz, kehribar, pembe, gök mavisiyle başlar: grafikler için uygundur.
- `style` ve `multicolor` yok.

## Örnek

```tsx
import { indigo, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("indigo");

// At build time: write its CSS to a file your page links.
export const css = themeCss(indigo);

// Start from it: same structure, your own accent and a new id.
export const brand = defineTheme({
  ...indigo,
  id: "brand", name: "Brand",
  light: { ...indigo.light, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" },
});

export const Settings = () => <ThemePicker />;
```

## Sık yapılan hatalar

- Kimlik beklenen yere tema nesnesini vermek: `setColorTheme`, `indigo` değil, `"indigo"` metnini alır.
- Dışa aktarılan nesnenin alanını değiştirmek (`indigo.radius = 8`): nesne dondurulmuştur. Yeni bir `defineTheme({ ...indigo, id: "benim" })` içine yay; aynı kimliği kullanmak yerleşik temayla çakışır.
- Fontların kurulu olduğunu varsaymak: yığın `system-ui` ve benzerleriyle biter; font dosyası yoksa yazı bozulmaz, sistem fontuna düşer.
