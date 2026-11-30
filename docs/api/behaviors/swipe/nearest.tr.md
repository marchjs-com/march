`nearest(points, target)` bir sayı listesinde, verilen sayıya en yakın değeri döndürür. Hareketlerde bu, oturtma
adımıdır: sayfanın ya da kaydırıcının duruş yerleri elindedir, kullanıcı bir konumun yakınında bırakmıştır ve oturulacak
durağı bilmen gerekir.

## Ne zaman kullanılır

- Bırakmadan sonra sayfayı, kaydırıcı başlığını ya da döngüyü sabit durak kümesine oturtmak: **nearest**, genelde
  **fling**'in sonucuyla beslenir.
- Herhangi bir sayı listesindeki en yakına yuvarlamak (izin verilen boyutlar, yakınlaştırma düzeyleri).
- Eşit adımlar (10'un katı): düz `Math.round(x / 10) * 10` daha basittir.

## Parametreler ve dönüş değeri

- `points`: boş olmayan, salt okunur sayı listesi. Sıralı olması gerekmez.
- `target`: karşılaştırılacak sayı.

`target`'a uzaklığı en küçük olan `points` öğesini döndürür; eşit yakınlıkta iki değerde listede önce gelen kazanır. Sonuç
listenin türünü korur; bu yüzden değişmez sayılardan oluşan bir demetle (`[0, 200, 400] as const`) onlardan biri olarak
türlenir. Listeyi değiştirmez. Boş liste hatadır: işlevin başlangıç değeri olmadığı için atar.

## Örnek

```ts
import { nearest, fling } from "march/behaviors/swipe";

const stops = [0, 200, 400] as const;

nearest(stops, 130);   // 200
nearest(stops, 100);   // 0: a tie goes to the earlier entry
nearest(stops, -50);   // 0
nearest(stops, 999);   // 400

// after a release at 150 px with speed 0.8 px/ms: 150 + 128 = 278 → 200
const target = nearest(stops, fling(150, 0.8));
```

## Sık yapılan hatalar

- Boş dizi vermek; önce koru.
- Elemanı taşımasını beklemek: yalnızca sayıyı döndürür, oraya animasyonu kendin yap.
