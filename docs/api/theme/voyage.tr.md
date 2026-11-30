`voyage` düz ve renkli bir koyu temadır: gölgesiz lacivert yüzeyler ve çok sayıda canlı vurgu (camgöbeği, mercan, sarı, yeşil, mor). Veri ve gezinme ağırlıklı ekranlar için yapılmıştır.

## Ne zaman kullanılır

Paneller, harita, seyahat, analitik: çok sayıda kategorinin ayırt edilebilir renk istediği yerler. Her şey düz olduğundan hiyerarşi derinlikten değil renkten ve boşluktan gelir.

## Nasıl çalışır

`voyage`, `defineTheme` ile yapılmış bir `ThemeDef`'tir (kimlik `"voyage"`, ad "Voyage"): renklerin, fontların ve temel köşe yarıçapının dondurulmuş açıklaması; henüz CSS değildir. Sayfaya iki yoldan ulaşır. Yerleşik temalar derleme sırasında stil dosyalarına çevrilir; uygulamada kimlikle geçersin: `march/ui`'den `setColorTheme("voyage")` o stil dosyasını yükler ve `<html>` üzerine `data-m-theme="voyage"` yazar (seçim hatırlanır). Bir derleme aracında ya da tema düzenleyicide `themeCss(voyage)` aynı CSS'i metin olarak verir. Geri kalan her şey (üzerine gelme tonları, çerçeveler, yumuşak zeminler) bu renklerden `color-mix()` ile türetilir; temayı değiştirmenin kod değiştirmeden her bileşeni yeniden boyamasının nedeni budur.

Görünümü:

- `style` ayarı: `surface: "flat"` (ince çizgi, gölge yok) ve `shadow: "none"` (büyük gölge basamakları 1 px çerçeve çizgisine dönüşür).
- `multicolor: true`: ilerleme, dönen gösterge ve iskeletler ilk dört kategori rengini (camgöbeği, mercan, sarı, yeşil) kullanır.
- Birincil ve düğme dolgusu camgöbeği `#4CC9F0` (yazı koyu, otomatik seçilir), special mercan `#FF6B6B`.
- Başlıklar Bricolage Grotesque 700, yarıçap 14 px.

## Örnek

```tsx
import { voyage, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("voyage");

// At build time: write its CSS to a file your page links.
export const css = themeCss(voyage);

// Start from it: same structure, your own accent and a new id.
const c = { ...voyage.dark, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" };
export const brand = defineTheme({ ...voyage, id: "brand", name: "Brand", light: c, dark: c });

export const Settings = () => <ThemePicker />;
```

## Sık yapılan hatalar

- Kimlik beklenen yere tema nesnesini vermek: `setColorTheme`, `voyage` değil, `"voyage"` metnini alır.
- Dışa aktarılan nesnenin alanını değiştirmek (`voyage.radius = 8`): nesne dondurulmuştur. Yeni bir `defineTheme({ ...voyage, id: "benim" })` içine yay; aynı kimliği kullanmak yerleşik temayla çakışır.
- Açık kip beklemek: `voyage` `alwaysDark`'tır; `light` renkleri kullanılmaz ve `ThemeToggle` onu açık yapamaz.
- Fontların kurulu olduğunu varsaymak: yığın `system-ui` ve benzerleriyle biter; font dosyası yoksa yazı bozulmaz, sistem fontuna düşer.
