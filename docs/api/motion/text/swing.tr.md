`swing(el, options?)` her karakteri askıdaki bir tabela gibi yerine bırakır: katlanmış ve saydam başlar, dikten öteye
sallanır, gitgide küçülen salınımlarla ileri geri gider ve durur.

## Ne zaman kullanılır

- Başlık, dükkan tabelası ya da etiket için oyunbaz, fiziksel bir giriş: **swing**.
- Sallanmasız tek katlanma: **flip**. Tam dönüş: **spin**. Yaylı esneme: **elastic**.
- Hafif giriş: **fade**, **rise**.

## Nasıl çalışır

Metin karakterlere bölünür ve her parçaya `transform-origin: 50% 0%` (üst kenar) verilir; menteşe gibi dönerler.
Anahtar kareler `perspective(400px) rotateX(...)` kullanır: -100deg (opacity 0), %40'ta 30deg, %65'te -15deg, %85'te
5deg, sonda 0deg; opacity ikinci kareden itibaren 1'dir. Varsayılanlar: 1000 ms, `"linear"` easing (sallanma zaten
anahtar karelerde) ve olağan 30 ms gecikme. Yalnızca transform ve opacity değişir. Sonunda düz metin geri gelir
(`keep` false); `{ out: true }` geriye doğru oynatır ve gizli biter.

Seçenekler ortak `TextOptions`'tır (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `out`, `iterations`,
`keep`, `essential`). Dönüş değeri `TextAnimation`'dır (`playback`, `split`, `finished`, `replay()`, `stop()`).
Azaltılmış hareket son duruma atlar.

## Örnek

```ts
import { swing } from "march/motion/text";

const sign = document.querySelector<HTMLElement>(".shop-sign")!;

// Slow it down and let the swing travel from the right end
swing(sign, { duration: 1400, from: "end" });
```

## Sık yapılan hatalar

- `"back"` gibi bir `easing` verip daha güzel sallanma beklemek: anahtar kareler zaten taşar, hareket sıçrak olur.
  `linear`'ı bırakın.
- `by: "line"` kullanmak: bütün bir satırın üst kenarından menteşelenmesi çok büyük bir harekettir; karakter ya da
  kelime daha iyi okunur.
