`measure(fn)`, sayfayı okuyan bir fonksiyonu (eleman boyutu, konum, kaydırma ofseti) sıraya koyar ve bir sonraki animasyon
karesinin okuma aşamasında bir kez çalıştırır. Yerleşimi okumak tek başına ucuz, stil yazmak da tek başına ucuzdur;
ama ikisini sırayla karıştırırsan tarayıcı yerleşimi tekrar tekrar hesaplar ("layout thrashing"). Hareket motorunun
tek saati her kareyi dört aşamada çalıştırır (okuma, güncelleme, yazma, çizim); `measure` okumanı ilk aşamaya koyar,
böylece aynı karedeki hiçbir `mutate` sayfayı değiştirmeden önce okursun.

## Ne zaman kullanılır

- Bir elemanın `getBoundingClientRect()`, `offsetWidth`, `scrollTop` ya da `getComputedStyle()` değerine ihtiyacın var
  ve hemen ardından başka elemanları değiştireceksin: okumayı `measure`, yazmayı `mutate` içinde yap.
- Her karede tekrar eden okuma: `{ phase: "read" }` ile **onFrame**.
- Başka bir aşamada tek seferlik iş ya da karenin `time` ve `dt` değerleri: **nextFrame**.
- Stil ya da öznitelik yazmak: **mutate**.

## Nasıl çalışır

`measure(fn)`, `nextFrame(fn, "read")` ile aynıdır. Fonksiyon bir kuyruğa eklenir, saat uyuyorsa uyandırılır. Sonraki
karede bir kez çağrılır ve unutulur. İçinde fırlatılan hata yakalanıp `console.error` ile yazılır; karedeki diğer
çağrıları durdurmaz. Sıraya girmiş işler hareket durdurulmuşken de çalışır: duraklatma yalnızca animasyon zamanını
dondurur, ölçmeni değil.

Aynı karenin daha önceki bir aşamasında sıraya konan iş o karede çalışır. Yani bir `measure` içinden çağırdığın
`mutate` aynı karede (önce okuma, sonra yazma) çalışır; bir `mutate` içinden çağırdığın `measure` ise sonraki kareyi
bekler.

## Parametreler

- `fn` - çalıştırılacak okuma, `() => void`. Aslında her kare fonksiyonu gibi `(time, dt)` ile çağrılır, ama
  genelde düz `() => void` yazarsın.

## Dönüş değeri

Bir iptal fonksiyonu. Kare çalışmadan önce çağırırsan `fn` hiç çağrılmaz. Kareden sonra bir şey yapmaz.

## Örnek

```ts
import { measure, mutate } from "march/motion";

// Move a tooltip next to its anchor without forcing a layout between reading and writing.
function placeTooltip(anchor: HTMLElement, tip: HTMLElement) {
  measure(() => {
    const a = anchor.getBoundingClientRect(); // read first...
    const t = tip.getBoundingClientRect();
    mutate(() => {                            // ...then write, in the same frame
      tip.style.transform = `translate(${a.left + (a.width - t.width) / 2}px, ${a.bottom + 8}px)`;
    });
  });
}
```

## Sık yapılan hatalar

- `mutate` içinde (ya da kendi yazmalarının ortasında) okumak: okuma yerleşimi zorlar ve yine thrashing'e dönersin.
  Okumalar `measure`'a gider.
- Sonucun eşzamanlı olmasını beklemek: `fn` şimdi değil, sonraki karede çalışır. Değerleri geri çağırmanın içinde
  kullan.
- Eleman gidince iptal etmeyi unutmak: dönen fonksiyonu sakla ve `onCleanup` içinde çağır.
