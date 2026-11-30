`steps(n, position)` süzülmeyen bir yavaşlama eğrisi (easing) üretir: değer, çevirmeli bir kitabın sayfaları ya da
tıklayan bir saatin akrebi gibi `n` eşit basamakta sıçrayarak ilerler. Motion motorunun her yerde kabul ettiği `Ease`
nesnesini döndürür ve CSS'teki `steps()` zamanlama işleviyle birebir aynı çalışır.

## Ne zaman kullanılır

- Sprite sheet ve kare kare çizimler: `background-position` değerini `n` sıçramada kaydır, her sıçrama bir kareyi gösterir.
- Daktilo efekti, tıklayarak sayan sayaç ya da bölmeli ilerleme çubuğu; yumuşak bir geçiş burada yanlış durur.
- Yumuşak geçiş istiyorsan (kayma, solma, hareket): bunun yerine `ease("out")`, `cubicBezier()` ya da `springEase()`.

## Nasıl çalışır

`n` sayısı 0..1 zaman çizgisini `n` eşit parçaya böler. Sıçramanın her parçanın neresinde olacağını `position` belirler;
anlamı CSS'tekiyle aynıdır:

- `"end"` (varsayılan, `"jump-end"` ile aynı): değer her parçanın başındaki değeri tutar, sonunda sıçrar. 1 değerine
  yalnızca en sonda ulaşır.
- `"start"` (`"jump-start"` ile aynı): değer her parçanın başında sıçrar; yani ilk basamak daha baştan 0'ın üstündedir.
- `"jump-none"`: 0'da da 1'de de sıçrama yoktur, iki uç da tutulur; `n - 1` sıçrama olur. En az 2 basamak ister (CSS alt sınırı); daha küçük `n` 2'ye yükseltilir.
- `"jump-both"`: iki uçta da sıçrar; `n + 1` sıçrama olur.

Sonuç, 0..1 ilerlemeyi basamaklı değere çeviren bir `ease(t)` işlevidir; `css` özelliği karşılığı olan metni taşır
(`"steps(4, jump-end)"`). CSS metni olduğu için animasyonun geri kalanı elveriyorsa animasyon yerel kalır (Web
Animations API ile compositor üzerinde çalışır).

## Parametreler

- `n` - basamak sayısı (eşit parça sayısı). Tam sayı, en az 1 (`"jump-none"` ile en az 2). Daha küçük değer alt sınıra yükseltilir; `0` ya da `NaN` 1 gibi davranır: sıfıra bölme olmaz.
- `position` - `"start"`, `"end"`, `"jump-start"`, `"jump-end"`, `"jump-none"` ya da `"jump-both"`. Varsayılan `"end"`.
  `"start"` ve `"end"`, `jump-` biçimlerinin kısaltmasıdır.

## Dönüş değeri

Bir `Ease`: ilerlemeyi (0..1) yavaşlatılmış ilerlemeye çeviren işlev; `.css` alanında CSS metni bulunur.

## Örnek

```ts
import { animate, steps } from "march/motion";

// An 8-frame sprite sheet, each frame 64px wide: the background jumps one frame at a time.
const sprite = document.querySelector<HTMLElement>(".walker")!;
animate(sprite, { backgroundPositionX: ["0px", "-512px"] }, {
  duration: 800,
  iterations: Infinity,
  easing: steps(8),
});

// Easings can also be given as a string, e.g. in a keyframes definition.
animate(sprite, { opacity: [0, 1] }, { duration: 600, easing: "steps(4, jump-both)" });
```

## Sık yapılan hatalar

- `n = 1` ile `"jump-none"` kullanmak: 2 basamak ister, yani `steps(1, "jump-none")` ile `steps(2, "jump-none")` aynıdır.
- `steps(8)` ile son karenin animasyon biter bitmez görüneceğini sanmak: varsayılan `"end"` ile son basamak yalnızca
  ilerleme 1 olduğunda görünür. `iterations: Infinity` ile dönen sprite döngülerinde istenen de budur.
- Tam sayı olmayan `n` vermek; CSS yalnızca tam sayıda basamak kabul eder.
