`QrCode`, bir metin için (bir bağlantı, bilet numarası, Wi-Fi bilgisi, iki adımlı doğrulama sırrı) net bir SVG QR kodu
çizer. Kodlayıcı `march/qr`'dır: kipi (sayısal, alfanümerik ya da UTF-8 bayt), sığan en küçük sürümü ve cezası en düşük
maskeyi standardın dediği gibi seçer; bu yüzden her telefon kamerası sonucu okur. Bileşen buna bir görünüm ekler: kare,
yuvarlak ya da noktalı modüller, kendi biçimi ve renginde köşe "gözleri", boşaltılmış ortada bir logo, bir alt yazı ve
karanlık modda da okunabilir kalması için arkasında açık renkli bir kart.

## Ne zaman kullanılır

- İnsanların telefonla taradığı bir bağlantı ya da kod: davet, bilet, masa menüsü, Wi-Fi kartı, 2FA kurulum ekranı.
- Yalnızca matris, bir canvas'a, PDF'e ya da baskı sayfasına çizmek için: `march/qr`'dan `qr()` ve `qrPath()` çağır.
- QR kodlarını kamerayla okumak: bu bileşen değil, `Camera`'nın `qr` kipidir (march/capture).

## Nasıl çalışır

`value` canlı okunur; her değişiklik yeniden kodlanır. Yeni kod eskisinin üstüne eklenir: eski SVG solarken yenisi
merkezden dalga halinde belirir (altı modül bandı dışa doğru zıplar, sonra gözler küçük bir aşmayla yerine oturur, en
son logo gelir). Hareket kapalıyken ya da azaltılmış harekette kod hemen değiştirilir.

- **Hata düzeltme.** `ecc` varsayılanı `"M"`'dir (kodun yaklaşık %15'i zarar görebilir). Bir `logo` ortayı kapattığı
  için o zaman varsayılan `"H"` olur (%30); logonun altındaki modüller çizilmez, logo kutusu kodun `logoSize` kadarıdır.
- **Kontrast.** `background="paper"` (varsayılan) iki temada da koyu modülleri açık bir kart üzerinde tutar, çünkü
  birçok tarayıcı açık-üstü-koyu kodları okuyamaz. `"theme"` sayfa renklerini kullanır, `"none"` kart çizmez.
- **Sessiz bölge.** `margin`, modül cinsinden boş kenardır (varsayılan 2). Yoğun bir arka planda standardın 4'ünü ver.
- **Çok uzun.** 40. sürüme sığmayan bir metin `fallback`'i gösterir (varsayılan kısa bir ileti) ve RangeError ile
  `onError`'ı çağırır.

## Prop'lar

- `value` — kodlanacak metin (string ya da erişimci).
- `ecc` — `"L" | "M" | "Q" | "H"`; `size` — px (varsayılan 192); `margin` — modül (varsayılan 2).
- `shape` — `"square" | "rounded" | "dot"`; `eyes` — `"square" | "rounded" | "circle"`.
- `color`, `eyeColor` — modüller ve gözler için tema belirteçleri; `background` — `"paper" | "theme" | "none"`.
- `logo` — bir görsel adresi ya da kendi düğümün; `logoSize` — 0,1 ile 0,3 arası (varsayılan 0,22).
- `caption` — kodun altındaki metin ya da düğüm; `label` — erişilebilir ad (varsayılan "QR code: <value>").
- `fallback`, `onError` — metin sığmadığında ne olacağı; `onCode(matrix)` — her seferinde kodlanan matris.
- `motion`, `reveal`, `leave`, `appear` — beliriş ve değişim: her biri `false`, bir hazır ayar (`"pop"`, `"fade"`,
  `"slide"`, `"rise"`), `{ duration, easing, stagger }` ya da kendi `(el, phase) => play(…)` işlevindir.

## Örnek

```tsx
import { QrCode } from "march/data";

function Invite(props: { code: string }) {
  return <QrCode value={`https://hadi.app/i/${props.code}`} logo="/logo.svg" shape="rounded" eyes="rounded"
    color="brand-blue" caption="Scan to join the group" />;
}
```

## Sık yapılan hatalar

- Koyu arka planda açık modüller (karanlık modda `background="theme"`): bazı tarayıcılar okuyamaz. Varsayılan kağıdı
  koru.
- Düşük `ecc` ile büyük bir logo: kod artık okunmaz. Logo varken `ecc`'yi verme (H olur) ve `logoSize`'ı 0,3 ya da
  altında tut.
- Çok uzun metinleri kodlamak: kod sıklaşır ve uzaktan taranması zorlaşır. Bunun yerine kısa bir bağlantı kodla.
