`formatValue(row, col)` tablonun bir hücre için gösterdiği metni döndürür. Hücrenin ham değerini (sütunun `value`
getter'ı ya da `row[key]`) okur ve okunur bir şeye çevirir: biçimlenmiş sayı ya da tarih, seçeneğin etiketi, "Yes" veya
"No", virgülle ayrılmış liste. `<Table>`, kart yerleşimi ve dışa aktarım hepsi bunu kullanır; böylece ekranla CSV
uyuşur. Bir hücreyi elle çizerken tablonun göstereceği metnin aynısını istediğinizde siz de çağırırsınız.

## Ne zaman kullanılır

- Bir sütunun `render(row)` fonksiyonunda varsayılan metni kullanıp üstüne eklemek için (biçimlenmiş değerin etrafına rozet).
- Kendi tablo işaretlemenizde ya da aynı sütunlardan kurulan bir raporda.
- Çalışan bir tablodan hücre metnini almak: `table.format(row, key)` aynısını yapar ve sütun anahtarı da kabul eder.
- Yalnızca ham değer gerekiyorsa: tablo durumundaki `valueOf(row, col)` (`table.valueOf`).

## Parametreler

- `row` — satır nesnesi.
- `col` — sütun tanımı (`key`, isteğe bağlı `value`, `format`, `options`). Normalleştirilmiş sütun şart değildir.

## Dönüş değeri

Görüntülenecek değer; kurallar şu sırayla denenir, uygulanan ilk kural kazanır:

1. `format` fonksiyonsa: `format(value, row)`; sonucu olduğu gibi döner.
2. `format` metinse: o adlı pipe uygulanır (`"date"`, `"money"`, … ya da sizin kaydettiğiniz).
3. `format` `[pipe, ...args]` dizisiyse: pipe argümanlarla uygulanır (`["money", "EUR"]`).
4. Sütunda `options` varsa ve değer birine eşitse: o seçeneğin etiketi.
5. Boolean: "Yes" ya da "No" (çevrilmiş).
6. Dizi: öğeleri `", "` ile birleştirilir.
7. `Date`: `date` pipe'ı.
8. `null` ya da `undefined`: boş metin.
9. Nesne: `JSON.stringify`; diğer her şey: `String(value)`.

Sonuç her zaman metin değildir: `format` fonksiyonu düğüm ya da sayı döndürebilir ve tablo onu olduğu gibi çizer.

## Örnek

```tsx
import { formatValue, type Column } from "march/table";

type Order = { id: number; total: number; paid: boolean; tags: string[]; status: string };
const order: Order = { id: 7, total: 1234.5, paid: true, tags: ["gift", "rush"], status: "p" };

const total: Column<Order> = { key: "total", format: ["money", "EUR"] };
const status: Column<Order> = { key: "status", options: [{ value: "p", label: "Processing" }] };

formatValue(order, total);                          // "€1,234.50" (the active locale decides the look)
formatValue(order, status);                         // "Processing"
formatValue(order, { key: "paid" });                // "Yes"
formatValue(order, { key: "tags" });                // "gift, rush"

// in a custom cell: keep the default text, add a badge
const col: Column<Order> = {
  key: "status",
  options: [{ value: "p", label: "Processing" }],
  render: (row) => <span class="badge">{formatValue(row, { key: "status", options: col.options })}</span>,
};
```

## Sık yapılan hatalar

- `render`'ın uygulanmasını beklemek: `formatValue` `render`'ı yok sayar; o hücre değil, metin kuralıdır.
- Sütun anahtarını metin olarak vermek: bir sütun nesnesi alır. Anahtar için `table.format(row, "key")` kullanın.
- Ham veride ISO metni olan tarihlerin `String(value)` ile biçimleneceğini sanmak: `format: "date"` vermezseniz metin
  kalırlar; yalnızca gerçek `Date` nesneleri kendiliğinden biçimlenir.
