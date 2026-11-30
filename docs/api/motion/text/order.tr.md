`order(n, from?)`, `n` parçanın her birinin gecikme sırasını (rank) döndürür: her parça için "dizinin başından ne kadar
uzaktayım" diyen bir sayı. Her metin efekti, bir parçanın başlangıç gecikmesini bulmak için rank'ı `stagger` ile
çarpar; `from: "center"` ya da `from: "random"`'ı çalıştıran şey `order`'dır.

## Ne zaman kullanılır

- Kendi sıralı efektinizi yazarken ya da başka bir animasyonu (kartlar, liste satırları) metin efektleriyle aynı
  desenlerle sürerken: **order**.
- Yalnızca yerleşik bir efektin nereden başlayacağını seçmek için: seçeneklerine `from` verin, `order`'ı kendiniz
  çağırmayın.

## Parametreler

- `n` - kaç parça olduğu. `0` boş dizi döndürür.
- `from` - dizinin nereden başladığı, varsayılan `"start"`:
  - `"start"`: rank'lar `0, 1, 2, ...` (önce ilk parça).
  - `"end"`: ters, son parçanın rank'ı 0.
  - `"center"`: ortaya uzaklık; ortadaki parçalar en düşük, uçlar en yüksek rank'ı alır. Çift sayıda parçada ortadaki
    ikisi de `0.5` olur.
  - `"edges"`: tersi; ilk ve son parçanın rank'ı 0, ortadakiler en yüksek.
  - `"random"`: `0..n-1` sayılarının karıştırılmış hâli. Her çağrı yeni bir sıra verir.

## Dönüş değeri

`n` sayılık bir dizi (gecikme değil, rank). Eşit rank'lar birlikte başlar. Gecikme için adımınızla çarpın: `delay =
base + rank[i] * step`.

## Örnek

```ts
import { order, splitText } from "march/motion/text";

const el = document.querySelector<HTMLElement>("h2")!;
const { parts, revert } = splitText(el, "char");

// Characters fade in from the middle outwards, 40 ms per rank
const ranks = order(parts.length, "center");
parts.forEach((p, i) => {
  p.animate({ opacity: [0, 1] }, { duration: 300, delay: ranks[i]! * 40, fill: "both" });
});
// Later: revert() puts the original text back
```

## Sık yapılan hatalar

- Rank'ları milisaniye sanmak: birimsiz, dizideki konumlardır.
- `"random"` ile iki kez aynı sırayı beklemek: bir kez hesaplayıp diziyi yeniden kullanın.
