`rotateIn(el, options?)` her karakteri dönerek yerine getirir: yarım tur dönmüş, küçük ve saydam başlar; hafif bir
taşmayla normal boyutuna ve açısına döner.

## Ne zaman kullanılır

- Başlık ya da kısa etiket için canlı, oyunbaz bir giriş: **rotateIn**.
- Dikey eksende (3B) dönüş: **spin**. Aşağı katlanma: **flip**. Düz ölçek girişi: **pop**, **zoomIn**.

## Nasıl çalışır

Metin karakterlere bölünür. Her biri `transform` değerini `rotate(-180deg) scale(0.3)`'ten `rotate(0deg) scale(1)`'e,
`opacity`'yi 0'dan 1'e götürür. Varsayılanlar: 700 ms, `"back"` easing (sonu aşıp geri döner, yani karakterler dikten
biraz öteye sallanır) ve 30 ms gecikme. Dönüş her karakterin kendi merkezi etrafındadır. Yalnızca transform ve opacity
değiştiği için akıcıdır. Sonunda düz metin geri gelir (`keep` false); `{ out: true }` geriye doğru oynatır, `stop()`'a
kadar gizli kalır.

Ortak `TextOptions` alır (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `out`, `iterations`, `keep`,
`essential`) ve `TextAnimation` döndürür (`playback`, `split`, `finished`, `replay()`, `stop()`). Azaltılmış hareket
son duruma atlar.

## Örnek

```ts
import { rotateIn } from "march/motion/text";

const label = document.querySelector<HTMLElement>(".label")!;

// Characters arrive from the outside in
rotateIn(label, { from: "edges", stagger: 40 });
```

## Sık yapılan hatalar

- `by: "line"` ile kullanmak: bütün bir satırın yarım tur dönmesi büyük ve dikkat dağıtan bir harekettir. Karakter ya
  da kelime kullanın.
- Boşluklar dönmez; kelimeler arasında yerinde kalırlar, efekt yalnızca görünen harflere uygulanır.
