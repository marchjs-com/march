`cream`, `hadi`'nin sıcak kâğıt üzerindeki hâlidir: krem bir sayfa (`#F7F3EA`), kırık beyaz kartlar ve aynı lacivert mürekkep; ürün daha sakin ve daha az "klinik" durur. Koyu kipte lacivert yerine espresso kahvesine döner.

## Ne zaman kullanılır

Okuma ağırlıklı ve içerik ürünleri (blog, dokümantasyon, tarif, günlük) ya da beyaz sayfanın gözü yorduğu her uygulama; HADİ'nin sıcaklığını daha ılık bir zeminle isteyenler için.

## Nasıl çalışır

`cream`, `defineTheme` ile yapılmış bir `ThemeDef`'tir (kimlik `"cream"`, ad "Classic Cream"): renklerin, fontların ve temel köşe yarıçapının dondurulmuş açıklaması; henüz CSS değildir. Sayfaya iki yoldan ulaşır. Yerleşik temalar derleme sırasında stil dosyalarına çevrilir; uygulamada kimlikle geçersin: `march/ui`'den `setColorTheme("cream")` o stil dosyasını yükler ve `<html>` üzerine `data-m-theme="cream"` yazar (seçim hatırlanır). Bir derleme aracında ya da tema düzenleyicide `themeCss(cream)` aynı CSS'i metin olarak verir. Geri kalan her şey (üzerine gelme tonları, çerçeveler, yumuşak zeminler) bu renklerden `color-mix()` ile türetilir; temayı değiştirmenin kod değiştirmeden her bileşeni yeniden boyamasının nedeni budur.

Bir açık, bir koyu renk takımı vardır; koyu olan, sistem koyu kipi tercih ettiğinde ya da `data-theme="dark"` konduğunda uygulanır.

Görünümü:

- Font Figtree, başlıklar Bricolage Grotesque (700), yarıçap 12 px.
- Açık kipte `primary` (yazı, odak, bağlantı) yanık turuncu `#B5520A`; ama dolu birincil düğme (`solid`) beyaz yazılı lacivert `#17344F`'dir. Koyu kipte `primary` `#F59A4A`, düğme dolgusu `#C2560A`.
- Durum renkleri krem üzerinde okunsun diye `hadi`'ninkilerden koyudur (danger `#B92D2D`, success `#3B7D16`).
- Marka rengi, `multicolor` ve `style` yok.

## Örnek

```tsx
import { cream, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("cream");

// At build time: write its CSS to a file your page links.
export const css = themeCss(cream);

// Start from it: same structure, your own accent and a new id.
export const brand = defineTheme({
  ...cream,
  id: "brand", name: "Brand",
  light: { ...cream.light, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" },
});

export const Settings = () => <ThemePicker />;
```

## Sık yapılan hatalar

- Kimlik beklenen yere tema nesnesini vermek: `setColorTheme`, `cream` değil, `"cream"` metnini alır.
- Dışa aktarılan nesnenin alanını değiştirmek (`cream.radius = 8`): nesne dondurulmuştur. Yeni bir `defineTheme({ ...cream, id: "benim" })` içine yay; aynı kimliği kullanmak yerleşik temayla çakışır.
- Fontların kurulu olduğunu varsaymak: yığın `system-ui` ve benzerleriyle biter; font dosyası yoksa yazı bozulmaz, sistem fontuna düşer.
