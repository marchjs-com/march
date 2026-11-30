`night` her zaman gece olan temadır: sistem açık kipte olsa bile lacivert bir sayfa ve soğuk mavi vurgular. Kimliği karanlık olan (medya oynatıcı, borsa tarzı panel, geliştirici aracı) ve açık/koyu ayarını izlememesi gereken ürünler içindir.

## Ne zaman kullanılır

Her zaman karanlık görünmesi gereken ürün. Açık kipi de olan lacivert bir tema istiyorsan `hadi` ya da `indigo`'yu al.

## Nasıl çalışır

`night`, `defineTheme` ile yapılmış bir `ThemeDef`'tir (kimlik `"night"`, ad "Night Blue"): renklerin, fontların ve temel köşe yarıçapının dondurulmuş açıklaması; henüz CSS değildir. Sayfaya iki yoldan ulaşır. Yerleşik temalar derleme sırasında stil dosyalarına çevrilir; uygulamada kimlikle geçersin: `march/ui`'den `setColorTheme("night")` o stil dosyasını yükler ve `<html>` üzerine `data-m-theme="night"` yazar (seçim hatırlanır). Bir derleme aracında ya da tema düzenleyicide `themeCss(night)` aynı CSS'i metin olarak verir. Geri kalan her şey (üzerine gelme tonları, çerçeveler, yumuşak zeminler) bu renklerden `color-mix()` ile türetilir; temayı değiştirmenin kod değiştirmeden her bileşeni yeniden boyamasının nedeni budur.

Görünümü:

- `alwaysDark: true`: üretilen CSS açık kipte de koyu renkleri boyar. Tanımda `light` bloğu vardır (`ThemeDef` ikisini de ister) ama renkleri sayfaya hiç ulaşmaz.
- Seçici noktaları (swatches) kullanılmayan `light` bloğundan değil, gerçekten görülen koyu renklerden gelir.
- Sayfa `#0B1A2A`, kartlar `#13283D`, birincil gök mavisi `#5CB8EC`, düğme dolgusu `#1D6AAE`.
- Font Figtree, başlıklar Bricolage Grotesque (700), yarıçap 14 px.

## Örnek

```tsx
import { night, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("night");

// At build time: write its CSS to a file your page links.
export const css = themeCss(night);

// Start from it: same structure, your own accent and a new id.
const c = { ...night.dark, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" };
export const brand = defineTheme({ ...night, id: "brand", name: "Brand", light: c, dark: c });

export const Settings = () => <ThemePicker />;
```

## Sık yapılan hatalar

- Kimlik beklenen yere tema nesnesini vermek: `setColorTheme`, `night` değil, `"night"` metnini alır.
- Dışa aktarılan nesnenin alanını değiştirmek (`night.radius = 8`): nesne dondurulmuştur. Yeni bir `defineTheme({ ...night, id: "benim" })` içine yay; aynı kimliği kullanmak yerleşik temayla çakışır.
- Açık kip beklemek: `night` `alwaysDark`'tır; `light` renkleri kullanılmaz ve `ThemeToggle` onu açık yapamaz.
- Fontların kurulu olduğunu varsaymak: yığın `system-ui` ve benzerleriyle biter; font dosyası yoksa yazı bozulmaz, sistem fontuna düşer.
