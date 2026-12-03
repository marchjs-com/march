`avoidShift(box, rects, margin?)`, akıllı altyazı yerleşimi için tek bir soruyu yanıtlar: altyazı kutusu, verdiğiniz dikdörtgenlerin (görüntüye gömülü yazı, skor kutusu, logo) hiçbirini örtmemesi için ne kadar kaymalı? `CaptionOverlay` "akıllı konum" için bunu kullanır.

## Ne zaman kullanılır

- Videonun üstüne kendi katmanınızı (altyazı, şarkı sözü satırı, filigran) koyuyor ve ekrandaki yazıdan kaçmasını istiyorsanız.
- Dikdörtgenleri sizin için bulan `detectTextBands()` ile birlikte.
- Birçok kutunun birbiriyle çarpışması için değil: tek kutuyu kaydırır.

## Parametreler

- `box`: katmanın yüksekliği ve genişliğinin kesirleriyle (0 ile 1) `{ top, bottom, left, right }`, yani bir `FracBox`.
- `rects`: uzak durulacak dikdörtgenler, `{ x, y, w, h }`, yine kesirlerle (`AvoidRect`).
- `margin`: bırakılacak boşluk, yüksekliğin kesri, varsayılan `0.015`.

## Dönüş değeri

Bir sayı: yüksekliğin kesri olarak kayma. Eksi yukarı, artı aşağı kaydırır. Kutu zaten açıksa ve çerçeve içinde açık kalacağı yer yoksa da `0`'dır. Adaylar her dikdörtgenin hemen üstü ya da altıdır; sığan en yakın kazanır, mesafe eşitse yukarıyı önce dener.

## Örnek

```tsx
import { avoidShift } from "march/player";

// the caption box sits in the bottom tenth; a lower-third title covers 70% to 92% of the height
const box = { top: 0.88, bottom: 0.98, left: 0.1, right: 0.9 };
const rects = [{ x: 0.05, y: 0.7, w: 0.5, h: 0.22 }];

const dy = avoidShift(box, rects); // negative: move up, just above the title
const style = { transform: `translateY(${dy * 100}%)` };
```

## Sık yapılan hatalar

- Sonucu piksel sanmak: katman yüksekliğinin kesridir.
- `0` değerini "açık" okumak: "yer yok" anlamına da gelebilir; fark önemliyse kutuyu dikdörtgenlerle kendiniz denetleyin.
