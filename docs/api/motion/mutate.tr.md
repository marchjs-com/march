`mutate(fn)`, sayfayı değiştiren bir fonksiyonu (stil, sınıf, öznitelik yazmak, düğüm taşımak) sıraya koyar ve bir sonraki
animasyon karesinin yazma aşamasında bir kez çalıştırır. Hareket motorunun tek saati her kareyi okuma, güncelleme,
yazma, çizim sırasıyla çalıştırır. Tüm DOM yazmalarını, o karenin bütün `measure` okumaları bittikten sonraki yazma
aşamasında topladığın için "layout thrashing"den kaçınırsın: tarayıcı sayfayı her yazmadan sonraki okumada değil, bir
kez yerleştirir.

## Ne zaman kullanılır

- Bir şey hesapladın ve şimdi DOM'a uygulaman gerekiyor, özellikle bir `measure`'ın hemen ardından: **mutate**.
- Her karede tekrarlanan yazmalar (kendi animasyon döngün): `{ phase: "write" }` ile **onFrame**.
- Boyut ve konum okumaları: **measure**.
- Ne saf okuma ne saf yazma olan tek seferlik iş ya da karenin `time` değerini isteyen iş: **nextFrame**.
- Elle döngü yazmadan bir değeri zamana yaymak: **animate**; motor zaten bu aşamada yazar.

## Nasıl çalışır

`mutate(fn)`, `nextFrame(fn, "write")` ile aynıdır. Geri çağırma yazma kuyruğuna girer, saat uyuyorsa uyandırılır. Karede
bir kez çalışır: o karenin tüm okumalarından ve güncelleme aşaması çağrılarından sonra; sonra atılır. Geri çağırma hata
fırlatırsa hata `console.error`'a gider ve karenin geri kalanı çalışmaya devam eder. Sıradaki işler hareket
durdurulmuşken de çalışır (duraklatma yalnızca animasyon zamanını dondurur).

Bir `measure` geri çağırmasının içinden `mutate` çağırırsan aynı karede çalışır (yazma aşaması okumadan sonra gelir).
Başka bir `mutate` geri çağırmasının içinden çağırırsan o karenin yazma aşaması için geç kalmış olursun; sonraki
karede çalışır.

## Parametreler

- `fn` - çalıştırılacak yazma, `() => void`.

## Dönüş değeri

Bir iptal fonksiyonu. Kare çalışmadan çağırırsan `fn` hiç çalışmaz; sonrasında bir şey yapmaz.

## Örnek

```ts
import { measure, mutate } from "march/motion";

// Give every card in a row the height of the tallest one.
function equalize(cards: HTMLElement[]) {
  measure(() => {
    const tallest = Math.max(...cards.map((c) => c.offsetHeight)); // all reads first
    mutate(() => {
      for (const c of cards) c.style.minHeight = `${tallest}px`;   // then all writes
    });
  });
}
```

## Sık yapılan hatalar

- Bir döngüde yazıp okumak (`el.style.width = ...; el.offsetWidth`); bunları `measure` ve `mutate` olarak ayırmamak:
  yazmadan sonraki her okuma yerleşimi baştan hesaplatır.
- Değişikliğin bir sonraki kod satırında görünmesini beklemek: sonraki karede uygulanır.
- Tekrarlayan bir zamanlayıcıda `mutate` ile animasyon yapmak: genel hızı, "hepsini durdur"u ve azaltılmış hareketi de
  dikkate alan `animate` ya da `onFrame` kullan.
