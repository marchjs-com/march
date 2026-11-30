`interpolatePath(from, to, options)`, **iki SVG şekli arasındaki dönüşümü** hazırlar. İki yolun `d` dizelerini
verirsiniz; size `mix(t)` fonksiyonu döner: 0 ile 1 arasında bir sayıyla çağırırsanız o kadar yol almış şeklin `d`
dizesini verir. 0'da tam olarak `from`, 1'de tam olarak `to` gelir. Kendi başına hiçbir şeyi canlandırmaz: ona
`animate()`, bir kaydırıcı, kaydırma konumu ya da bir yaydan ilerleme değeri verin.

## Ne zaman kullanılır

- Zamandan başka bir şeyle sürülen kendi dönüşümünüz için (kaydırmaya ya da kaydırıcıya bağlı şekil değişimi).
- Kare başına özel kod gerektiren bir dönüşüm için. Yaygın durum için (bir `<path>`'i zamanla başka bir `d`'ye
  dönüştürmek) bu fonksiyonu bir motor animasyonuna saran `morphPath(el, to, options)` kullanın.
- Yol boyunca hareket için `followPath()`, çizgi çizmek için `drawPath()`.

## Nasıl çalışır

Çağırdığınızda iki stratejiden birini bir kez seçer:

1. **Aynı yapı**: iki yolun komut listesi aynıdır ve her komutun sayı adedi aynıdır (örneğin `M … C … C … Z` ile kurulmuş
   iki şekil). Sayılar tek tek karıştırılır; eğriler eğri kalır, sonuç tam ve ucuzdur. Yay komutlarının bayrak gibi üç
   sayısı (dönüş, large-arc, sweep) karıştırılmaz, `from`'dan alınır.
2. **Farklı yapı**: iki yol düzleştirilip eşit aralıklı aynı sayıda noktaya yeniden örneklenir (her birinin en uzun alt
   yolu) ve noktalar karıştırılır; sonuç bir çoklu çizgi `d`'sidir (`M … L … Z`). İki şekil de kapalıysa ikincisinin
   başlangıç noktası, noktaların en az yol alacağı konuma döndürülür; böylece yıldız, kendi içinden bükülmeden daireye
   dönüşür.

Sonuçtaki sayılar 2 ondalığa yuvarlanır. Yeniden örnekleme stratejisinde her şeklin yalnızca bir alt yolu katılır.

## Parametreler

- `from` (`string`): başlangıç şeklinin `d`'si.
- `to` (`string`): bitiş şeklinin `d`'si.
- `options.points` (sayı, varsayılan `72`): yeniden örnekleme stratejisinin kullandığı nokta sayısı. Yükseldikçe daha
  düzgün ve ağır olur; aynı yapıdaki yollarda etkisi yoktur.

## Dönüş değeri

`(t: number) => string`: `t` ilerlemesindeki `d`. 0 ve altındaki `t` tam yazdığınız `from`'u, 1 ve üstü `to`'yu döndürür.
Bu yüzden aşma (1'i geçen yay) dışa taşmaz, kenetlenir.

## Örnek

```tsx
import { interpolatePath } from "march/motion";

const star = "M50 5 L61 38 L95 38 L67 58 L78 92 L50 71 L22 92 L33 58 L5 38 L39 38 Z";
const circle = "M50 5 A45 45 0 1 1 49.99 5 Z";
const mix = interpolatePath(star, circle, { points: 96 });

export function MorphSlider() {
  let $t = 0;
  return (
    <div>
      <svg viewBox="0 0 100 100" width="160"><path d={mix(Number($t))} fill="currentColor" /></svg>
      <input type="range" min="0" max="1" step="0.01" bind:value={$t} />
    </div>
  );
}
```

## Sık yapılan hatalar

- Yapılar farklıyken eğrilerin korunmasını beklemek: sonuç çoklu çizgidir (72+ noktada yeterince düzgün ama eğri
  değil). Gerçek eğri için iki şekle de aynı komutları verin.
- Birden çok alt yolu olan bir yolun hepsinin dönüşmesini beklemek: yeniden örneklemede yalnızca en uzunu kullanılır.
- Her karede `interpolatePath` çağırmak: karıştırıcıyı bir kez kurun, her karede `mix(t)` çağırın.
