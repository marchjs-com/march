`shimmer(el, options?)` metnin üzerinden tekrar tekrar bir ışık bandı geçirir; metal üzerinde ışığın parlaması ya da
"yükleniyor" iskeleti gibi. Harfler kendi rengini korur, yalnızca daha açık bir parlama içlerinden geçer. Bu bir
döngüdür.

## Ne zaman kullanılır

- Premium görünümlü başlık, "pro" rozeti, yükleniyor hissi veren yer tutucu etiket: **shimmer**.
- Parlama yerine renk gökkuşağı: **rainbow**. Bir kez çalışan parlama: **gradientSweep**.
- Metnin arkasında yumuşak hale: **glow**.

## Nasıl çalışır

`shimmer`, başlarken elementin hesaplanmış yazı rengini bir kez okur ve metni satırlara böler (varsayılan `by:
"line"`). Her satıra, satırdan %250 geniş bir `background-image` verilir:
`linear-gradient(110deg, <renk> 35%, <açık renk> 50%, <renk> 65%)`; metne kırpılır (`background-clip: text`), gerçek
`color` ise `transparent` olur. Açık renk `color-mix(in oklab, <renk> 20%, white)`'tır. Efekt `backgroundPosition`'ı
`100% 0%`'dan `-150% 0%`'a götürür, bant süzülerek geçer. Varsayılanlar: `iterations: Infinity`, geçiş başına 1800 ms,
`"linear"` easing ve satırlar arası 160 ms gecikme. `stop()` çağrılana kadar sürer; `stop()` düz metni geri koyar.

Seçenekler ortak `TextOptions`'tır (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `iterations`, ...).
Döngüler ekran dışındayken ve "pause all" ile durur; azaltılmış harekette durağan kalır. `TextAnimation` döndürür.

## Örnek

```ts
import { shimmer } from "march/motion/text";

const label = document.querySelector<HTMLElement>(".pro-label")!;

// A slower shine, three passes, then stop on its own
shimmer(label, { duration: 2600, iterations: 3 });
```

## Sık yapılan hatalar

- Efekt çalışırken yazı rengini değiştirmek (tema değişimi): renk başlangıçta yakalanır; yeni rengi almak için
  `shimmer`'ı yeniden çağırın.
- Gradyan ya da görselle tanımlı renkte çalışmasını beklemek: efekt metnin dolgusunu kendi dolgusuyla değiştirir.
- Zemini yazıyla aynı renk olan elementte kullanmak: parlama görünmez.
