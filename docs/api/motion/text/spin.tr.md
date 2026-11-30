`spin(el, options?)` her karakteri dikey ekseni etrafında tam bir tur döndürür; yerine dönen bir madeni para gibi.
Aynı anda görünür olur. 3B dönüş her harfin kısa süre kenarını göstermesini sağlar.

## Ne zaman kullanılır

- Logo kelimesi, başlık ya da skor için gösterişli giriş: **spin**.
- Ölçekli düz yarım tur: **rotateIn**. Aşağı katlanma: **flip**. Askıda sallanan karakterler: **swing**.
- Sakin, düz giriş: **rise**, **fade**.

## Nasıl çalışır

Metin karakterlere bölünür. Her biri `transform` değerini `perspective(400px) rotateY(-360deg)`'den
`perspective(400px) rotateY(0deg)`'e götürür; opacity `[0, 1, 1]` gider, yani karakter yolun yarısında tamamen görünür
ve yalnızca ilk kısımda saydamdır. Varsayılanlar: 900 ms, `"in-out"` easing ve göreli yavaş 50 ms gecikme; kelime bir
dalga gibi döner. Yalnızca transform ve opacity değişir. Sonunda düz metin geri gelir (`keep` false); `{ out: true }`
geriye doğru oynatır, `stop()`'a kadar gizli kalır.

Ortak `TextOptions` alır (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `out`, `iterations`, `keep`,
`essential`) ve `TextAnimation` döndürür (`playback`, `split`, `finished`, `replay()`, `stop()`). Azaltılmış hareket
son duruma atlar.

## Örnek

```ts
import { spin } from "march/motion/text";

const brand = document.querySelector<HTMLElement>(".brand-word")!;

// All letters spin together, then the text comes back to normal
const a = spin(brand, { stagger: 0, duration: 1100 });
a.finished.then(() => console.log("done"));
```

## Sık yapılan hatalar

- `by: "line"` kullanmak: bütün bir satırın ekseninde dönmesi harflerin dönmesi gibi değil, kartın çevrilmesi gibi
  görünür.
- Kısa süre ile büyük gecikmeyi birleştirmek: ilk harf çoktan durduğunda son harf hâlâ dönüyor olabilir.
