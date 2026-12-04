`transferText(labels, loaded, total, speed, eta)`, bir aktarımın sayılar satırının parçalarını metin dizisi olarak
döndürür: miktar ("40 MB'ın 12 MB'ı", toplam bilinmiyorsa yalnız "12 MB"), hız ("3,2 MB/sn", yalnız bir şey
ilerlerken) ve kalan süre ("0:12 kaldı", yalnız hız ve tahmin biliniyorsa). `TransferRow` sayılar satırını bununla
çizer, `UploadQueue` özetini bununla yazar; böylece bir liste ve satırları hep aynı şeyi aynı sözlerle söyler. Kendi
satırını ya da özetini (bir bildirim, bir durum çubuğu, bir toast) çizerken aynı metinleri istiyorsan kullan. Baytlar
geçerli dile göre biçimlenir; süre `formatDuration` ile yazılır.

## Parametreler

- `labels` — bir `TransferRowLabels` nesnesi ya da `undefined`: içindeki `of(loaded, total)`, `speed(perSecond)` ve
  `left(time)` yerleşik, çevrilmiş metinlerin yerine geçer. Aldıkları dizeler zaten biçimlenmiştir.
- `loaded`, `total` — aktarılan ve toplam bayt (`total` 0: bilinmiyor).
- `speed` — saniyede bayt (0 ya da altı: hız ve kalan süre yok).
- `eta` — kalan saniye (sonlu değilse ya da 0 ise: kalan süre yok).

## Örnek

```tsx
import { transferText } from "march/ui";
import { uploads } from "march/managers/upload";

// bütün kuyruk için, satırlarla aynı sözlerle bir durum çubuğu satırı
function QueueStatus() {
  const q = uploads();
  return <span>{() => {
    const s = q.totals();
    return transferText(undefined, s.loaded, s.size, s.speed, s.eta).join(" · ");
  }}</span>;
}

// bir parça için kendi sözlerin, diğerleri yerleşik kalır
transferText({ left: (time) => `yaklaşık ${time} kaldı` }, 12e6, 40e6, 3.2e6, 9);
```

## Sık yapılan hatalar

- Kilobayt ya da megabayt vermek: her miktar bayttır, birimi fonksiyon seçer.
- Duraklatılmışken hız beklemek: hız olarak 0 ver, hız ve kalan süre satırdan düşer.
