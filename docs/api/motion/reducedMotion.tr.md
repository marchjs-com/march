`reducedMotion()` tek bir soruyu yanıtlar: uygulama şu an hareketten kaçınmalı mı? Kişi işletim sisteminden hareketin
azaltılmasını istediyse (`prefers-reduced-motion: reduce` ayarı, canlı izlenir) ya da uygulamanız
`setReducedMotion(true)` ile zorladıysa `true` döner. Çok hareketli animasyonlar bazı insanlarda baş dönmesi ve mide
bulantısı yapabilir; bu yüzden her March animasyonu ve bileşeni bu değere bakar, sizin kodunuz da bakmalıdır.

## Ne zaman kullanılır

- Kendi animasyon kodunuzu yazıyor (canvas döngüsü, özel kaydırma efekti) ve onu atlamak ya da kısaltmak istiyorsanız:
  `reducedMotion()`.
- Ayarlarda "Hareketi azalt" anahtarı gösteriyorsanız: anahtarın durumunu buradan okuyun, `setReducedMotion` ile yazın.
- Yalnızca `animate`, `spring`, `reveal` ve diğer `march/motion` yardımcılarını kullanıyorsanız kontrole gerek yok;
  onlar zaten bakar. Değer `true` iken motor temel olmayan animasyonları anında bitirir.

## Nasıl çalışır

Değer iki kaynağı birleştirir: `setReducedMotion`'ın verdiği geçersiz kılma (`null` değilse), aksi halde sistemin medya
sorgusu. Bir sinyal üzerinden okunur; `reducedMotion()`'ı bir `effect`, türetilmiş değer ya da JSX içinde çağırırsanız
tercih değişince o kod yeniden çalışır. Her değişimde `<html data-m-reduced>` eklenir ya da kaldırılır; böylece CSS
(üretilen keyframe sınıfları, `motion.css`) aynı ayarı izler. Abone olmaması gereken sıcak kodlarda motor içeride
izlenmeyen bir okuma kullanır.

## Dönüş değeri

`boolean`: `true`, azalt demektir.

## Örnek

```tsx
import { reducedMotion, animate } from "march/motion";

function Welcome() {
  const wave = (el: HTMLElement) => {
    // skip the decorative wave for people who asked for less motion
    if (reducedMotion()) return;
    animate(el, "wobble");
  };
  return (
    <p>
      Welcome back <span ref={wave}>👋</span>
      {reducedMotion() ? <small> (animations are reduced)</small> : null}
    </p>
  );
}
```

## Sık yapılan hatalar

- Değeri açılışta bir kez okuyup sabitte saklamak: uygulama çalışırken değişir; ihtiyaç duyduğunuz yerde çağırın.
- Süsle birlikte bilgiyi de atlamak: gerçek ilerlemeyi gösteren bir gösterge yine güncellenmeli; hareketi azaltın,
  anlamı değil.
- `false`'u "kullanıcı hareket istiyor" diye okumak: yalnızca azaltılmasını istemediği anlamına gelir.
