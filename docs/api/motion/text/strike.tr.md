`strike(el, options?)` metnin üstünden, her satırın başından sonuna bir çizgi çeker; eski bir fiyatı ya da biten bir
işi çizmek gibi. Çizgi animasyondan sonra da kalır, sonuç "bu artık geçerli değil" diye okunur.

## Ne zaman kullanılır

- Eski fiyatı, tamamlanmış yapılacak işi ya da değiştirilen kelimeyi çizmek: **strike**.
- Metnin altına çizgi: **underline**. Fosforlu kalem zemini: **highlight**. Metnin üstünden geçen renk bandı:
  **gradientSweep**.
- Animasyonsuz kalıcı üstü çizili stil: düz CSS `text-decoration: line-through`.

## Nasıl çalışır

Metin satırlara bölünür (varsayılan `by: "line"`; metin sarsa bile görsel satır başına bir işaret). `strike`, her
satırın arka planı olarak tek renkli bir `linear-gradient` koyar; satır yüksekliğinin %58'inde (x-yüksekliğinin
ortası civarı), 0.08em kalınlığında. `backgroundSize` değerini `0% 0.08em`'den `100% 0.08em`'e götürür. Fazladan
element eklenmez; çizgi okuma yönünde çizilir (RTL'de sağ kenardan başlar). Varsayılanlar: 700 ms, `"in-out"`
easing, satırlar arası 160 ms gecikme ve `keep: true`: çizgi animasyondan sonra kalır, yalnızca `stop()` ile kalkar.
`{ out: true }` geriye oynatır, çizgiyi siler.

Seçenekler: `color` (herhangi bir CSS rengi, varsayılan `currentColor`, yani yazı rengini alır) ve ortak `TextOptions`
(`duration`, `stagger`, `easing`, `delay`, `from`, `out`, `essential`). `TextAnimation` döndürür. Azaltılmış harekette
çizgi anında görünür.

## Örnek

```ts
import { strike } from "march/motion/text";

const oldPrice = document.querySelector<HTMLElement>(".old-price")!;

// A red line drawn over 500 ms
const a = strike(oldPrice, { color: "#ef4444", duration: 500 });

// Undo it later
a.stop();
```

## Sık yapılan hatalar

- `finished`'ın işaretin kalktığı anlamına geldiğini sanmak: `keep: true` ile işaret kalır; kaldırmak için `stop()`
  çağırın.
- Kendi arka plan görseli olan metinde kullanmak: çizgi satırın arka planıdır, onu değiştirir.
