`flatten(d, steps)`, bir SVG yol dizesini (`d` özelliği) **düz çoklu çizgilere** çevirir: düz çizgilerle birleşen
noktaların listeleri. Eğriler ve yaylar kısa düz parçalarla yaklaşık olarak ifade edilir; böylece sonrasındaki her şey
(uzunluk ölçmek, yüzde 40'taki noktayı almak, iki şekli karşılaştırmak) yalnızca düz çizgilerle uğraşır.
`pathLength()`, `pathSampler()`, `resample()`, `interpolatePath()` ve SVG yardımcıları `followPath()` ile `morphPath()`
altındaki geometri adımı budur.

## Ne zaman kullanılır

- Bir yolun gerçek noktalarına ihtiyacınız varsa, örneğin canvas'a çizmek ya da vurma testi yapmak için.
- Motorun kullandığı ayrıştırıcının üzerine kendi SVG hareket yardımcınızı yazıyorsanız.
- Yol uzunluğu için `pathLength(d)`, "yüzde 30'daki nokta ve açı" için `pathSampler(d)`, bir yolu diğerine dönüştürmek
  için `interpolatePath()` kullanın; onlar `flatten`'ı sizin yerinize çağırır.

## Nasıl çalışır

`d` komut komut ayrıştırılır (`M L H V C S Q T A Z`, mutlak ve göreli). Her `M` yeni bir alt yol başlatır. Kübik
(`C`, `S`) ve ikinci dereceden (`Q`, `T`) eğriler her biri `steps` noktaya örneklenir; eliptik yaylar (`A`) SVG'nin uç
nokta biçiminden merkez biçimine çevrilip benzer yoğunlukta örneklenir. `Z` alt yolu kapatır: çoklu çizgiye başlangıca
dönen son bir nokta eklenir (zaten orada değilse) ve `closed` `true` olur. İki noktadan azı kalan alt yollar (tek
başına bir `M`) atılır.

## Parametreler

- `d` (`string`): `<path d="…">` içinde yazıldığı biçimiyle yol verisi.
- `steps` (sayı, varsayılan `16`): eğri parçası başına nokta sayısı. Yükseldikçe daha düzgün ve daha ağır olur; tipik
  simgelerde 16 gözle ayırt edilmez, büyük şekiller 32 ya da daha fazlasını isteyebilir.

## Dönüş değeri

`{ pts: number[]; closed: boolean }[]`: her alt yol için bir kayıt. `pts` düzdür: `[x0, y0, x1, y1, …]`.

## Örnek

```ts
import { flatten } from "march/motion";

// A rounded "tab" shape: one subpath with a curve and a close command
const polys = flatten("M0 40 L0 10 Q0 0 10 0 L50 0 Q60 0 60 10 L60 40 Z", 8);

const ctx = (document.querySelector("canvas") as HTMLCanvasElement).getContext("2d")!;
for (const { pts, closed } of polys) {
  ctx.beginPath();
  ctx.moveTo(pts[0]!, pts[1]!);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i]!, pts[i + 1]!);
  if (closed) ctx.closePath();
  ctx.stroke();
}
```

## Sık yapılan hatalar

- Sonucu kesin sanmak: eğriler çoklu çizgidir. Buradan ölçülen uzunluk biraz kısa çıkar; hassasiyet için `steps`'i
  artırın.
- Tek bir dizi beklemek: tek `M`'li yol için bile sonuç alt yol dizisidir.
- Bütün bir `<svg>` dizesini ya da `points="…"` özelliğini vermek: yalnızca `d` sözdizimi anlaşılır.
