`resample`, bir SVG yolunu (`d` dizesi) uzunluğu boyunca eşit aralıklı, sabit sayıda noktaya çevirir. Çizimleri farklı iki
şeklin (10 düz kenarlı bir yıldız, 4 eğriden oluşan bir daire) nokta nokta karşılaştırılabilmesini sağlayan adımdır;
birini diğerine dönüştürmek için tam olarak buna ihtiyaç vardır. March'ın `morphPath` ve `interpolatePath`
yardımcıları, iki yol aynı komutları paylaşmıyorsa içeride bunu kullanır.

## Ne zaman kullanılır

- Kendi yol dönüşümünüzü, grafiğinizi ya da özel animasyonunuzu kuruyor ve iki şekilden aynı sayıda nokta
  gerekiyorsa: **resample**.
- Yalnızca bir yolun diğerine dönüşmesini istiyorsanız: `morphPath` (SVG yardımcıları) ya da `interpolatePath`;
  `resample`'ı sizin yerinize çağırırlar.
- Tek bir yolda belirli bir uzaklıktaki noktayı ve yönü istiyorsanız: bunun yerine `pathSampler`.

## Nasıl çalışır

Yol önce çoklu çizgilere düzleştirilir (eğriler kısa düz parçalar olur). Yolun birkaç alt yolu varsa (birden çok `M`
komutu) `resample` yalnızca en uzununu alır. Sonra o kenar çizgisi boyunca yürür ve birbirinden eşit uzaklıkta `n`
nokta döndürür; böylece uzun ve kısa kenarlar aynı nokta yoğunluğunu alır. Açık yolda ilk nokta başlangıç, son nokta
bitiştir. Kapalı yolda (`Z` ile bitiyorsa) noktalar bir tur atar ve ilk nokta sonda tekrarlanmaz; son nokta başlangıçtan
bir adım öncedir.

## Parametreler

- `d` — SVG yol verisi; her komut olabilir (`M L H V C S Q T A Z`, mutlak ya da göreli).
- `n` — nokta sayısı, varsayılan `64`. Çok nokta eğrileri daha iyi izler ama animasyonu pahalılaştırır.

## Dönüş değeri

`{ pts, closed }`: `pts`, `n * 2` sayılık düz bir dizidir `[x0, y0, x1, y1, …]`; `closed` şeklin kapalı olup olmadığını
söyler. `pts`'i `toD(pts, closed)`'a vererek tekrar `d` dizesi alırsınız.

## Örnek

```ts
import { resample, toD } from "march/motion";

const star = "M50 5 L61 38 L95 38 L67 58 L78 92 L50 71 L22 92 L33 58 L5 38 L39 38 Z";
const circle = "M50 5 A45 45 0 1 1 49.9 5 Z";

// both shapes now have exactly 48 points, so point i of one matches point i of the other
const a = resample(star, 48);
const b = resample(circle, 48);

// a hand-made halfway shape
const mid = a.pts.map((v, i) => v + (b.pts[i]! - v) * 0.5);
const d = toD(mid, a.closed && b.closed);
```

## Sık yapılan hatalar

- Birden çok şekil içeren bir yoldan hepsini beklemek: yalnızca en uzun alt yol kullanılır.
- Başlangıç noktalarının hizalı olduğunu varsaymak: iki şeklin 0. noktası karşı taraflarda olabilir;
  `interpolatePath` kapalı şekillerin başlangıcını yolculuğu azaltacak biçimde döndürür, elle yapılan dönüşüm
  döndürmez.
- Eğri için çok küçük bir `n` (örneğin 6) kullanmak: sonuç çokgen olur.
