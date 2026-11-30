`studio`, IDE benzeri uygulamalar için temadır: ince çerçeveli lacivert paneller, etkin sekme ve bırakma işareti için turuncu, odak, sürükleme bölgeleri ve ayırıcılar için gökyüzü mavisi. Sıkıdır (dar boşluklar, küçük denetimler) ve bir açık, bir koyu kipi vardır; adını aldığı lacivert görünüm koyu kiptir.

## Ne zaman kullanılır

Kod düzenleyicileri, çok sayıda kenetli paneli olan panolar, `march/app-ui` ile yapılan araçlar (sekme şeritleri, ayırıcılar, bırakma bölgeleri) ve bir çalışma tezgâhı gibi görünmesi gereken her ürün. Nötr gri masaüstü hissi için `graphite`, hiçbir zaman açılmayan lacivert tema için `night` kullan.

## Nasıl çalışır

`studio`, `defineTheme` ile yapılmış bir `ThemeDef`'tir (kimlik `"studio"`, ad "Studio"): renklerin, fontların ve temel köşe yarıçapının dondurulmuş açıklaması; henüz CSS değildir. Sayfaya iki yoldan ulaşır. Yerleşik temalar derleme sırasında stil dosyalarına çevrilir; uygulamada kimlikle geçersin: `march/ui`'den `setColorTheme("studio")` o stil dosyasını yükler ve `<html>` üzerine `data-m-theme="studio"` yazar (seçim hatırlanır). Bir derleme aracında ya da tema düzenleyicide `themeCss(studio)` aynı CSS'i metin olarak verir. Geri kalan her şey (üzerine gelme tonları, çerçeveler, yumuşak zeminler) bu renklerden `color-mix()` ile türetilir; temayı değiştirmenin kod değiştirmeden her bileşeni yeniden boyamasının nedeni budur.

Bir açık, bir koyu renk takımı vardır; koyu olan, sistem koyu kipi tercih ettiğinde ya da `data-theme="dark"` konduğunda uygulanır. `studio` aynı zamanda `THEMES` içindedir; yani her yerleşik tema için bir stil dosyası yazan bir derleme onu da kapsar ve `<ThemePicker />` onu listeler.

Görünümü:

- Fontlar: gövde ve başlıklarda Bricolage Grotesque (başlık kalınlığı 800); `font-mono`, `ui-monospace` ile başlayan bir tek aralıklı yığındır, böylece kod yerel görünür.
- Köşe yarıçapı 12 px; `style` ayarı `density: "compact"` ve `tracking: 0`.
- Koyu: sayfa `#0A1929`, paneller `#152D45`, yükseltilmiş parçalar `#1A3653`, ince çizgiler `#244460`, birincil renk olarak turuncu `#FF9A45`, uygulamanın arkasındaki sahne `#07131F`.
- Açık: sayfa `#F6F8FB`, beyaz yüzeyler, koyu mavi metin `#24384C`; birincil renk daha koyu bir turuncu `#B4560A`'dır, böylece beyaz üstünde metin okunur kalır; düğme dolguları marka turuncusunu kullanır.
- Marka kurdelesinin geçişi (turuncu, mavi, yeşil, mor) `mark` ve parıltı renkleri için kullanılır.

## Örnek

```tsx
import { studio, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("studio");

// At build time: write its CSS to a file your page links.
export const css = themeCss(studio);

// Start from it: same structure, your own accent and a new id.
export const brand = defineTheme({
  ...studio,
  id: "brand", name: "Brand",
  dark: { ...studio.dark, primary: "#5CD6A8", solid: "#0B6E4F", onSolid: "#FFFFFF" },
});

export const Settings = () => <ThemePicker />;
```

## Sık yapılan hatalar

- Kimlik beklenen yere tema nesnesini vermek: `setColorTheme`, `studio` değil `"studio"` metnini alır.
- Dışa aktarılan nesnenin bir alanını değiştirmek (`studio.radius = 8`): dondurulmuştur. Onu yeni bir `defineTheme({ ...studio, id: "mine" })` içine yay; aynı kimliği yeniden kullanmak yerleşik olanla çakışır.
- Açık kipte lacivert görünüm beklemek: açık renk takımı soluk tonludur; lacivert paneller koyu kipe aittir (hiç açılmayan lacivert için `night` kullan).
- Fontların kurulu olduğunu varsaymak: yığın `system-ui` ve benzerleriyle biter; font dosyası yoksa metin bozulmaz, sistem fontu kullanılır.
