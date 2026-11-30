`aurora` vitrin temasıdır: her zaman koyu; hafifçe aydınlatılmış lacivert bir sayfanın üzerinde süzülen şeffaf cam paneller, kartların ve düğmelerin çevresinde parlayan hanımeli moru kenar ve gradyan dolgulu birincil düğmeler.

## Ne zaman kullanılır

Açılış sayfaları, medya ve yapay zekâ ürünleri; modern ve biraz büyülü hissettirmesi gereken her şey. Cam, arkasında aydınlatılmış bir zemin ister; bu yüzden temanın arka planını koruyan sayfalara uyar, düz bir zemine değil.

## Nasıl çalışır

`aurora`, `defineTheme` ile yapılmış bir `ThemeDef`'tir (kimlik `"aurora"`, ad "Aurora"): renklerin, fontların ve temel köşe yarıçapının dondurulmuş açıklaması; henüz CSS değildir. Sayfaya iki yoldan ulaşır. Yerleşik temalar derleme sırasında stil dosyalarına çevrilir; uygulamada kimlikle geçersin: `march/ui`'den `setColorTheme("aurora")` o stil dosyasını yükler ve `<html>` üzerine `data-m-theme="aurora"` yazar (seçim hatırlanır). Bir derleme aracında ya da tema düzenleyicide `themeCss(aurora)` aynı CSS'i metin olarak verir. Geri kalan her şey (üzerine gelme tonları, çerçeveler, yumuşak zeminler) bu renklerden `color-mix()` ile türetilir; temayı değiştirmenin kod değiştirmeden her bileşeni yeniden boyamasının nedeni budur.

Görünümü:

- `style` ayarı: `surface: "glass"` (paneller, bulanık ve doygun bir arka plan üzerinde yüzey renginin yaklaşık %58'i; yazı renginde ince çizgi ve üstte bir ışık çizgisi), `glow: 0.55` (panellerde 1 px vurgu halkası ve yumuşak hale, dolu düğmelerin altında parıltı), `accent: "gradient"` (birincil dolgu, `solid` renginden `special` rengine akar), `tracking: -0.02` (daha sıkı başlıklar).
- Sayfanın kendisi `--m-bg-image` ile parıltı renklerinde (hanımeli moru, mor, camgöbeği) üç yumuşak ışık alır; cam paneller bunu bulanıklaştırır.
- `alwaysDark: true` olduğundan iki kip için tek palet kullanılır (`light` ve `dark` aynı nesnedir).
- Font Figtree, başlıklar Bricolage Grotesque (700), yarıçap 16 px.

## Örnek

```tsx
import { aurora, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("aurora");

// At build time: write its CSS to a file your page links.
export const css = themeCss(aurora);

// Start from it: same structure, your own accent and a new id.
const c = { ...aurora.dark, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" };
export const brand = defineTheme({ ...aurora, id: "brand", name: "Brand", light: c, dark: c });

export const Settings = () => <ThemePicker />;
```

## Sık yapılan hatalar

- Kimlik beklenen yere tema nesnesini vermek: `setColorTheme`, `aurora` değil, `"aurora"` metnini alır.
- Dışa aktarılan nesnenin alanını değiştirmek (`aurora.radius = 8`): nesne dondurulmuştur. Yeni bir `defineTheme({ ...aurora, id: "benim" })` içine yay; aynı kimliği kullanmak yerleşik temayla çakışır.
- Açık kip beklemek: `aurora` `alwaysDark`'tır; `light` renkleri kullanılmaz ve `ThemeToggle` onu açık yapamaz.
- Fontların kurulu olduğunu varsaymak: yığın `system-ui` ve benzerleriyle biter; font dosyası yoksa yazı bozulmaz, sistem fontuna düşer.
