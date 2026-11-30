`tilt(el, options?)` metni kelime kelime içeri getirir: her kelime 3B uzayda yan dönmüş, kenarı üzerinde duran bir kart
gibi başlar ve solarak belirirken düzleşir. Metni uzağa taşımadan derinlik hissi vermek istediğiniz başlıklarda ve
kısa cümlelerde kullanın.

## Ne zaman kullanılır

- 3B hissi veren bir başlık ya da giriş cümlesi: **tilt**. Daha sade bir giriş için `rise` veya `fade`.
- Kelimeler yandan değil derinlikten gelsin istiyorsanız: `perspective`.
- Kelime değil harf döndürmek istiyorsanız: `flip` veya `rotateIn`.

## Nasıl çalışır

`tilt` öğenin metnini **kelimelere** böler (`by: "word"`) ve her kelimeyi `perspective(600px) rotateY(70deg)` (ya da
`-70deg`) ve opaklık 0 durumundan, dönüş 0 ve opaklık 1 durumuna taşır. Kelimeler başlangıç kenarları etrafında döner:
soldan sağa metinde sol kenar, sağdan sola metinde sağ kenar (açı da aynalanır). Yalnız `transform` ve `opacity`
değiştiği için animasyon kompozitörde çalışır.

Varsayılanlar: kelime başına `duration` 800 ms, `easing` `"expo"`, kelimeler arası `stagger` 90 ms. `TextOptions`'ın
tamamı kabul edilir: `by` (birimi değiştirir), `duration`, `stagger`, `easing`, `delay`, `from` (`"start"`, `"end"`,
`"center"`, `"edges"`, `"random"`), `out`, `iterations`, `keep`, `essential`.

- Bölme, ekran okuyucular için gerçek metnin gizli bir kopyasını tutar; hareket eden parçalar `aria-hidden`'dır.
- Giriş animasyonu bitince düz metni geri koyar (`keep: false`). `out: true` onu geriye doğru, çıkış olarak oynatır;
  kelimeler siz `stop()` çağırana kadar gizli kalır.
- Aynı öğede başka bir metin animasyonu çağırırsanız öncekini önce durdurur.
- Azaltılmış harekette animasyon doğrudan bitiş durumuna atlar; `essential: true` verirseniz oynar.

## Dönüş değeri

Bir `TextAnimation`: `playback` (motor zaman çizelgesi: `pause()`, `seek()`, `reverse()`), `split`, `finished`
(bitince ya da durdurulunca çözülen söz), `replay()` ve `stop()` (iptal eder, özgün metni geri koyar).

## Örnek

```tsx
import { tilt, type TextAnimation } from "march/motion/text";
import { onCleanup } from "march";

function Hero() {
  let title!: HTMLElement;

  // Run once the heading is in the DOM; stop when the component goes away
  let anim: TextAnimation | undefined;
  queueMicrotask(() => { anim = tilt(title, { stagger: 70, from: "start" }); });
  onCleanup(() => anim?.stop());

  return <h1 bind:this={title}>Daha hızlı kur, daha sakin yayınla</h1>;
}
```

## Sık yapılan hatalar

- Henüz bağlanmamış, metni olmayan bir öğede çağırmak: bölünecek bir şey yoktur.
- `by: "char"`'ın varsayılan olduğunu sanmak; `tilt` siz değiştirmedikçe kelimelerle çalışır.
- Animasyon oynarken öğenin metnini değiştirmek: önce `stop()` çağırın, sonra metni değiştirip yeniden oynatın.
