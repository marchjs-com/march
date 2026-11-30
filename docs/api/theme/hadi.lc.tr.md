`hadi`, March'ın varsayılan temasıdır: HADİ Sosyal markasının görünümü. Açık kipte soluk mavi-gri bir sayfa (`#F2F6F9`), beyaz kartlar ve lacivert mürekkep (`#17344F`) yazı; koyu kipte derin bir lacivert gece. Vurgu HADİ turuncusudur; diğer üç marka rengi (mavi, yeşil, mor) `brand-*` belirteçleri ve ilk kategori renkleri olarak hazırdır.

## Ne zaman kullanılır

Başka bir tema seçmek için nedenin yoksa bunu kullan: kimse `setColorTheme` çağırmadan önce uygulamanın aldığı temadır. HADİ'nin yapısıyla bir marka teması istediğinde de başlangıç noktasıdır (yay, renkleri değiştir).

## Nasıl çalışır

`hadi`, `defineTheme` ile yapılmış bir `ThemeDef`'tir (kimlik `"hadi"`, ad "HADİ"): renklerin, fontların ve temel köşe yarıçapının dondurulmuş açıklaması; henüz CSS değildir. Sayfaya iki yoldan ulaşır. Yerleşik temalar derleme sırasında stil dosyalarına çevrilir; uygulamada kimlikle geçersin: `march/ui`'den `setColorTheme("hadi")` o stil dosyasını yükler ve `<html>` üzerine `data-m-theme="hadi"` yazar (seçim hatırlanır). Bir derleme aracında ya da tema düzenleyicide `themeCss(hadi)` aynı CSS'i metin olarak verir. Geri kalan her şey (üzerine gelme tonları, çerçeveler, yumuşak zeminler) bu renklerden `color-mix()` ile türetilir; temayı değiştirmenin kod değiştirmeden her bileşeni yeniden boyamasının nedeni budur.

Bir açık, bir koyu renk takımı vardır; koyu olan, sistem koyu kipi tercih ettiğinde ya da `data-theme="dark"` konduğunda uygulanır.

Görünümü:

- Font Figtree, başlıklar Bricolage Grotesque (kalınlık 700), temel köşe yarıçapı 12 px.
- Birincil renk iki kipte de turuncudur (`#F2801F`): `--m-primary` dolgu, çizgi ve ikon için saf renktir; `--m-primary-text` onun yazı olarak okunan (AA 4,5:1) tonudur. Info mavi, special mor, success yeşil, warn altın sarısıdır.
- Yumuşak zeminleriyle yedi `brand-*` rengi (turuncu, mavi, yeşil, mor, altın, pembe, lacivert); koyu kipte mor `#C95BB5`'e açılır.
- `multicolor: true`: ilerleme çubukları, dönen göstergeler, iskeletler ve OTP kutuları tek vurgu yerine ilk dört kategori rengini (turuncu, mavi, yeşil, mor) kullanır.
- `style` yok: sıradan yumuşak paneller, yerleşik gölgeler, normal yoğunluk.

## Örnek

```tsx
import { hadi, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("hadi");

// At build time: write its CSS to a file your page links.
export const css = themeCss(hadi);

// Start from it: same structure, your own accent and a new id.
export const brand = defineTheme({
  ...hadi,
  id: "brand", name: "Brand",
  light: { ...hadi.light, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" },
});

export const Settings = () => <ThemePicker />;
```

## Sık yapılan hatalar

- Kimlik beklenen yere tema nesnesini vermek: `setColorTheme`, `hadi` değil, `"hadi"` metnini alır.
- Dışa aktarılan nesnenin alanını değiştirmek (`hadi.radius = 8`): nesne dondurulmuştur. Yeni bir `defineTheme({ ...hadi, id: "benim" })` içine yay; aynı kimliği kullanmak yerleşik temayla çakışır.
- Fontların kurulu olduğunu varsaymak: yığın `system-ui` ve benzerleriyle biter; font dosyası yoksa yazı bozulmaz, sistem fontuna düşer.
