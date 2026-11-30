`arrowStep(event, rtl?)`, bir tuş basışını "ne kadar hareket edilecek" bilgisine çevirir: sürüklemenin klavye karşılığıdır.
Bir kaydırıcıdan, renk alanından ya da `track()` ile sürüklediğiniz herhangi bir denetimden gelen `keydown` olayını
verin; ok, Page, Home ya da End tuşu için adımı, bunlardan biri değilse `null` döndürür.

## Ne zaman kullanılır

- Fareyle de sürüklenen denetimin klavye desteği (özel kaydırıcı, iki eksenli seçici): **arrowStep**. Yalnız sürüklenen
  denetim fare olmadan kullanılamaz; bu, erişilebilir yapmanın bir parçasıdır.
- Hazır bir ayırıcı: `resizeHandle()` tuşları zaten sizin için işler.
- Düğmeler ya da liste öğeleri arasında odak taşımak: `rovingFocus()` / `listNav()`.

## Nasıl çalışır

`e.key` ve `e.shiftKey` okur ve `{ dx, dy, home?, end? }` döndürür:

- `ArrowRight` / `ArrowLeft`: `dx` +1 / −1 (`rtl` true ise yer değiştirir; böylece "sağ" görsel sağ kalır ve değer satır
  sonuna doğru artar).
- `ArrowUp` / `ArrowDown`: `dy` −1 / +1.
- Shift basılıyken ok adımları 1 yerine 10 olur.
- `PageUp` / `PageDown`: `dy` −10 / +10 (her zaman büyük adım).
- `Home` / `End`: sıfır adımla `home: true` / `end: true`; en küçük ya da en büyük değere atlamayı siz yaparsınız.
- Başka her tuş: `null`.

`preventDefault()` çağırmaz ve hiçbir şeyi hareket ettirmez: adımı kendi biriminizle çarpın ve uygulayın.

## Örnek

```ts
import { arrowStep } from "march/behaviors/drag";

// a 2-D picker: x and y in 0..100
function onKey(e: KeyboardEvent, pos: { x: number; y: number }, set: (x: number, y: number) => void, rtl = false) {
  const s = arrowStep(e, rtl);
  if (!s) return;                       // not a navigation key: leave it alone
  e.preventDefault();                   // we handled it: do not scroll the page
  if (s.home) return set(0, 0);
  if (s.end) return set(100, 100);
  const clamp = (v: number) => Math.min(100, Math.max(0, v));
  set(clamp(pos.x + s.dx), clamp(pos.y + s.dy));
}
```

## Sık yapılan hatalar

- `preventDefault()` unutmak: ok tuşları sayfayı da kaydırır.
- Sağdan sola düzenlerde `rtl`'yi yok saymak: yatay oklar ters hissedilir.
- `dy`'yi "yukarı pozitif" sanmak: ArrowUp −1 verir; y'nin aşağı arttığı ekran koordinatlarıyla uyumludur.
