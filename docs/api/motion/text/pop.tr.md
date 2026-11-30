`pop(el, options?)` her karakteri yerine patlatır: hiçten büyür, boyutunun %130'una taşar ve %100'de yerleşir; bu sırada
görünür olur. Kısa metinler için oyunbaz ve enerjik bir giriştir.

## Ne zaman kullanılır

- Kısa, vurucu metinler: skor, rozet etiketi, "Yeni!" etiketi, düğme yazısı: **pop**.
- Taşmasız, daha yumuşak giriş: **fade** ya da **rise**. Büyükten normale küçülme: **zoomIn**.
- Daha yaylı, esneyen his: **elastic**. Düşen harfler: **bounceIn**.

## Nasıl çalışır

Metin karakterlere bölünür (`splitText`, erişilebilir ve grapheme güvenli) ve her karakter hareket motorunda üç
anahtar kare oynatır: `opacity: 0` ile `scale(0)`, sürenin %60'ında `scale(1.3)`, sonra `scale(1)`. Varsayılanlar: 500
ms, ortak varsayılan easing `"out"` ve karakterler arası 30 ms gecikme. Yalnızca transform ve opacity değiştiği için
akıcı kalır. Karakterler kendi merkezinden ölçeklenir (`transform-origin` değişmez). Bitince düz metin geri gelir
(`keep` false); `{ out: true }` geriye doğru oynatır, gizli biter ve parçaları `stop()`'a kadar yerinde bırakır.

Ortak `TextOptions` seçeneklerini (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `out`, `iterations`,
`keep`, `essential`) alır ve `TextAnimation` döndürür (`playback`, `split`, `finished`, `replay()`, `stop()`).
Azaltılmış harekette son duruma atlar.

## Örnek

```ts
import { pop } from "march/motion/text";

const badge = document.querySelector<HTMLElement>(".badge")!;

// Pop the characters in from the middle outwards, slightly slower
pop(badge, { from: "center", duration: 650 });
```

## Sık yapılan hatalar

- Uzun paragraflarda kullanmak: her karakter ölçeklendiği için okuması yorucu olur. `by: "word"` tercih edin.
- `easing: "back"` ya da `"elastic"` verip temiz sonuç beklemek: anahtar kareler zaten taşmayı içerir, ek sekme üst
  üste biner. Varsayılan easing'i bırakın.
- Bitmeden tekrar çağırmak: çalışan animasyon durdurulur ve baştan başlar.
