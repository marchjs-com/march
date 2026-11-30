`perspective(el, options?)` metni derinlikten öne getirir: her kelime uzakta, geriye yatık ve saydam başlar, sonra
normal yerine doğru yükselir. Sakin, sinematik başlıklara yakışır.

## Ne zaman kullanılır

- Biraz derinlikle "gelmesi" gereken başlık ya da kısa cümle: **perspective**.
- Diğer 3B girişler: **flip** (karakterler aşağı katlanır), **tilt** (kelimeler yandan döner), **swing**, **spin**.
- 3B olmayan düz giriş: **rise**, **fade**.

## Nasıl çalışır

Metin kelimelere bölünür (bu efektin varsayılanı `by: "word"`; harfleri birleşen yazılar zaten hep kelime kullanır).
Her kelime `opacity: 0` ile `perspective(500px) translateZ(-400px) rotateX(50deg)` değerinden `opacity: 1` ile
`perspective(500px) translateZ(0px) rotateX(0deg)` değerine gider. Varsayılanlar: 900 ms, `"expo"` easing, kelimeler
arası 90 ms gecikme. Yalnızca transform ve opacity oynadığı için compositor'da çalışır. Bitince düz metin geri gelir
(`keep` false); `{ out: true }` geriye doğru oynatır ve kelimeler `stop()`'a kadar gizli kalır.

Ortak `TextOptions` verilebilir (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `out`, `iterations`, `keep`,
`essential`). Dönüş değeri `TextAnimation`'dır (`playback`, `split`, `finished`, `replay()`, `stop()`). Azaltılmış
harekette son duruma atlar.

## Örnek

```ts
import { perspective } from "march/motion/text";

const title = document.querySelector<HTMLElement>(".hero-title")!;

// Longer and starting from the last word
perspective(title, { duration: 1200, from: "end" });
```

## Sık yapılan hatalar

- Uzun metinde `by: "char"` kullanmak: her karakterin kendi kaçış noktası olur, görüntü karışır. Kelimede kalın.
- Dar bir üst elemente `overflow: hidden` vermek: kelimeler derinlikte yol alırken kırpılabilir.
- 3B'nin fareyi izlemesini beklemek. Bu tek seferlik bir giriştir; fareye tepki için `magnetic` ve `repel` var.
