`compareRow`, bir karşılaştırma tablosunun tek satırını kendi ürününüz açısından puanlar: diğer tüm sütunların önünde mi,
en iyisiyle eşit mi, yoksa geride mi? `HonestCompare` hangi satırların "Ahead" ya da "Behind" etiketi alacağına, özetin
nasıl sayacağına ve "only where we are behind" düğmesinin hangi satırları tutacağına karar vermek için her satırda onu
çağırır. Kendi özetinizi kurmak ya da verinizi test etmek için siz de çağırabilirsiniz.

## Ne zaman kullanılır

- Bir `CompareRow`'un sonucunu tablonun dışında okumak (örneğin "2 alanda geride" gibi bir başlık, bir grafik):
  **compareRow**.
- Tablonun kendisini çizmek: `HonestCompare`.

## Nasıl çalışır

Hücre değerleri puanlanır: `true` = 2, `"partial"` = 1, `false` = 0. Başka her değer (metin, sayı, düğüm, `null`,
`undefined`) **puanlanmaz**.

1. Kendi puanınız `us` sütun kimliğindeki değerdir. Puanlanmıyorsa satır da puanlanmaz: `null`.
2. Diğer sütunların puanları toplanır, puanlanmayanlar atlanır. Hiçbiri kalmazsa sonuç `null`'dır.
3. Puanınız diğerlerinin **en iyisiyle** karşılaştırılır: yüksekse `1` (önde), eşitse `0` (eşit), düşükse `-1` (geride).

Yani bir rakibin gerisinde olmak, diğerlerini geçseniz bile "geride" saymak için yeterlidir.

## Parametreler

- `row` — bir `CompareRow`: `{ label, values, note? }`; `values` sütun kimliklerini hücre değerlerine eşler.
- `us` — kendi sütununuzun kimliği (`HonestCompare`'de `us` prop'udur, varsayılan `"us"`).

## Dönüş değeri

Yukarıda anlatıldığı gibi `1`, `0`, `-1` ya da `null`.

## Örnek

```tsx
import { compareRow, type CompareRow } from "march/landing";

const offline: CompareRow = { label: "Works offline", values: { us: "partial", a: true, b: false } };
const price: CompareRow = { label: "Free plan", values: { us: true, a: true } };
const support: CompareRow = { label: "Support", values: { us: "24/7 chat", a: "email" } };

console.log(compareRow(offline, "us")); // -1: "a" scores 2, we score 1
console.log(compareRow(price, "us"));   // 0: level with the best
console.log(compareRow(support, "us")); // null: text is not scored
```

## Sık yapılan hatalar

- `us` sütununuzdan farklı bir kimlik kullanmak: kendi hücreniz bulunamadığı için her satırda sonuç `null` olur.
- Metnin sayılmasını beklemek: yalnız `true`, `"partial"` ve `false` puanlanır; hükmü bir boolean'a, ayrıntıyı `note`'a
  koyun.
- Ortalama beklemek: ortalamayla değil, tek en iyi rakiple karşılaştırır.
