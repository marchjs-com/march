`windowRange(n, xs, w)`, canlı bir grafik için tek soruyu yanıtlar: `n` satır ve bir pencere ayarı verildiğinde satırların
hangi dilimi çizilmeli? Tutulacak ilk ve son indeksi döndürür. Grafikler `window` prop'u için bunu çağırır; büyüyen bir
seriyi kendi görünümünle çizerken aynı kuralları izlemek istiyorsan sen de çağırabilirsin.

## Ne zaman kullanılır

- Grafiğin büyüyen serinin yalnızca son kısmını göstermesini istiyorsan: grafiğin `window` prop'unu ver, işlevi grafik
  çağırır. İşleve nadiren ihtiyaç duyarsın.
- Bir grafiğin gösterdiği satırların aynısını göstermesi gereken özel bir görünüm (tablo, mini grafik, kendi canvas'ın)
  yapıyorsan.
- Yalnızca görünümü değil veriyi kesmek istiyorsan (bellek büyümesin): dizi üzerinde **windowed** kullan.

## Nasıl çalışır

Saf bir işlevdir: sinyal yok, yan etki yok. Satırlar x'e göre artan sıralı olmalıdır. Sonuç, uçları dahil bir indeks
çiftidir `[a, b]`:

- satır yoksa (`n` 0): `[0, -1]`, boş aralık (b, a'dan küçük);
- `w` `null` / `undefined` ise: hepsi, `[0, n - 1]`;
- `w` bir sayı ya da `{ last: k }` ise: son `k` satır. `k` aşağı yuvarlanır ve en az 1'dir; olandan fazlası istenirse hepsi
  tutulur;
- `w` `{ ms: span }` ise: x'i en yeni x'ten (`xs[n - 1]`) en çok `span` uzaktaki satırlar; milisaniyelik zaman eksenleri
  içindir. `last` ve `ms` birlikte verilirse ikisi de uygulanır, daha sıkı olan kazanır.

`b` her zaman `n - 1`'dir: pencere yalnızca eski satırları atar, yenileri asla.

## Parametreler

- `n` — kaç satır olduğu.
- `xs` — her satırın x değeri (epoch ms ya da sayı), artan sıralı, en az `n` uzunlukta. Yalnızca `ms` için okunur.
- `w` — pencere: bir sayı, `{ last?, ms? }` ya da pencere yoksa `null` / `undefined` (`WindowProp` türü).

## Dönüş değeri

`[a, b]`, satırlara uçları dahil indeksler: `rows.slice(a, b + 1)`.

## Örnek

```ts
import { windowRange } from "march/charts";

const ticks = [{ t: 1000, v: 1 }, { t: 2000, v: 3 }, { t: 9000, v: 2 }, { t: 10000, v: 5 }];
const xs = ticks.map((r) => r.t);

windowRange(ticks.length, xs, 2);              // [2, 3]  the last two rows
windowRange(ticks.length, xs, { ms: 2000 });   // [2, 3]  rows within 2 s of the newest (10000)
windowRange(ticks.length, xs, null);           // [0, 3]  everything

const [a, b] = windowRange(ticks.length, xs, { last: 3 });
const visible = ticks.slice(a, b + 1);         // note the + 1: b is inclusive
```

## Sık yapılan hatalar

- `b`'nin dahil olduğunu unutmak: `slice(a, b + 1)` kullan.
- `{ ms }` ile sıralı olmayan x değerleri vermek: tarama en yeni satırın sonda olduğunu varsayar.
- Dizini küçültmesini beklemek: yalnızca indeks döndürür. Eski satırları gerçekten atmak için `windowed` kullan.
