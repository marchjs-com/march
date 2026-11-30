`statOf`, bir serinin tek bir özet sayısını hesaplar: ortalama, medyan, en küçük ya da en büyük. Grafikler bunu çizimin
üzerinden geçen "ortalama 42" gibi referans çizgileri için kullanır; siz de kendi çizgilerinizi konumlamak ya da rakamı yazdırmak
için kullanabilirsiniz.

## Ne zaman kullanılır

- Bir serinin ortalamasında ya da medyanında yatay referans çizgisi, ya da en küçük ve en büyük değeri etiketlemek.
- Başka istatistikler (yüzdelikler, standart sapma): kendiniz hesaplayın.

## Nasıl çalışır

Hesaplamadan önce `null`, `undefined` ve sonlu olmayan değerleri (`NaN`, `Infinity`) yok sayar; böylece serideki boşluklar
sonucu bozmaz. `"min"` ve `"max"` kalan değerlerin en küçüğünü ve en büyüğünü döndürür; `"average"` aritmetik ortalamadır;
`"median"` sıralı sayıların ortadaki değeridir, adet çiftse ortadaki ikisinin ortalaması. Hiç sayı kalmazsa `null` döner.
Girdi dizisi değişmez.

Grafikte genelde kendiniz çağırmazsınız: grafiğin referans işaretlerine `{ y: "average" }` yazın; grafik bunu görünen seri için
çevrilmiş etiketle ("Ortalama 42") yapar.

## Parametreler

- `vals` — sayılar; `null` / `undefined` olabilir.
- `s` — `"average"`, `"median"`, `"min"` ya da `"max"`.

## Dönüş değeri

`number | null`.

## Örnek

```ts
import { statOf } from "march/charts";

const latency = [120, 95, null, 310, 88, 101];

statOf(latency, "average"); // 142.8
statOf(latency, "median");  // 101
statOf(latency, "min");     // 88
statOf([null, NaN], "max"); // null
```

## Sık yapılan hatalar

- Sonucun her zaman sayı olduğunu sanmak: boş seri için `null`.
- `null` girişlerin 0 sayılmasını beklemek: atlanırlar.
