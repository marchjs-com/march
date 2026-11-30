`skewIn(el, options?)` her karakteri yandan kaydırırken öne eğik tutar, sonra doğrultur. Eğim hızlı, sportif bir his
verir: italik bir yazı yerine fren yapıyormuş gibi. Yön, yazı yönünü izler.

## Ne zaman kullanılır

- Hızlı, enerjik başlıklar (spor, lansman, kampanya): **skewIn**.
- Eğimsiz düz kayma: **slideIn**. Kelimelerin 3B dönmesi: **tilt**.
- Sakin giriş: **rise**, **fade**.

## Nasıl çalışır

Metin karakterlere bölünür. `skewIn` başlarken `isRtl(el)` değerini bir kez okur (LTR için işaret `+1`, RTL için `-1`).
Her karakter `transform` değerini `translateX(1em) skewX(-40deg)`'den `translateX(0em) skewX(0deg)`'e (RTL'de işaretler
döner), `opacity`'yi 0'dan 1'e götürür. Yönü not edin: `slideIn`'den farklı olarak LTR'de karakterler sağdan gelir,
eğilerek sola kayar. Varsayılanlar: 600 ms, `"expo"` easing, 30 ms gecikme. Sonunda düz metin geri gelir (`keep`
false); `{ out: true }` geriye doğru oynatır ve gizli biter.

Seçenekler ortak `TextOptions`'tır (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `out`, `iterations`,
`keep`, `essential`). Dönüş değeri `TextAnimation`'dır (`playback`, `split`, `finished`, `replay()`, `stop()`).
Azaltılmış hareket sona atlar.

## Örnek

```ts
import { skewIn } from "march/motion/text";

const headline = document.querySelector<HTMLElement>(".sale-headline")!;

// Run by words so the lean reads as one gesture per word
skewIn(headline, { by: "word", stagger: 80 });
```

## Sık yapılan hatalar

- `slideIn` gibi soldan gelmesini beklemek: LTR için kaydırma pozitiftir, yani sağdan girer.
- Aynı parçalarda kendi `transform` değerinizi kullanmak: efekt oynarken parçaların `transform`'u ona aittir.
