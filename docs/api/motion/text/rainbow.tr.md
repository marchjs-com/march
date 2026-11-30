`rainbow(el, options?)` her karakterin rengini gökkuşağının tonları arasında döndürür; karakterler arası kayıklıkla
renkler metin boyunca hareket eden bir tayf gibi akar. Bu bir döngüdür.

## Ne zaman kullanılır

- Oyunbaz, şenlikli ya da "yaratıcı araç" başlığı, oyun adı, sürpriz: **rainbow**.
- Kendi yazı renginiz üzerinde tek bir gezen parlama: **shimmer**. Bir kez süpüren renk bandı: **gradientSweep**.
- Marka renginde kalması gereken metin: kullanmayın, `color`'ı geçersiz kılar.

## Nasıl çalışır

Metin karakterlere bölünür. Her biri `color` değerini altı durak boyunca gezdirir: `hsl(0 85% 55%)` (kırmızı),
`hsl(60 85% 45%)` (sarı), `hsl(120 70% 40%)` (yeşil), `hsl(200 85% 50%)` (mavi), `hsl(280 75% 58%)` (mor) ve tekrar
kırmızı. Varsayılanlar: `iterations: Infinity`, döngü başına 2400 ms, `"linear"` easing ve 90 ms gecikme; komşu
karakterler farklı tonlarda olur. Renkler sabit değerlerdir, temanızı okumaz; `color` Web Animations motoruyla
oynatıldığından tarayıcı metni her karede yeniden boyar (transform efektlerinden ağırdır, başlıkta sorun olmaz).
`stop()` çağrılana kadar sürer; `stop()` düz metni ve özgün rengi geri koyar.

Hızı `duration`, ton kaymasını `stagger` (`0` tüm metni birlikte değiştirir), ayrıca `by: "word"` ya da `from` ile
değiştirmek için ortak `TextOptions` verin. Döngüler ekran dışındayken ve "pause all" ile durur; azaltılmış harekette
durağan kalır. `TextAnimation` döndürür.

## Örnek

```ts
import { rainbow } from "march/motion/text";

const title = document.querySelector<HTMLElement>(".party-title")!;

// A slower, wider spectrum
const a = rainbow(title, { duration: 4000, stagger: 150 });

// Stop it on pointer leave
title.addEventListener("pointerleave", () => a.stop(), { once: true });
```

## Sık yapılan hatalar

- Kontrast oranı gereken metinde kullanmak: beyaz üzerinde sarı gibi tonlar kontrastı sağlamaz. Süs için kullanın.
- Aynı elementte `shimmer` ya da `gradientSweep` ile birleştirmek: yeni efekt eskisini durdurur.
