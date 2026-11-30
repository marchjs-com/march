`LAYOUT_V`, **kaydedilmiş düzen biçiminin sürüm numarasıdır**, şu an `1`. Her `DockTree` bunu `v` alanında taşır ve
`restoreLayout` kaydedilmiş düzeni yalnızca `v`'si bu sabite eşitse kabul eder.

## Ne zaman kullanılır

Nadiren okunur. Düzenleri kendin sakladığında (veritabanı, dosya, `DockLayout`'un `persist` anahtarı) önem kazanır:
farklı `v`'li, eski ya da yeni bir March'ın yazdığı düzen `restoreLayout` tarafından **yok sayılır** (`null` döner) ve
`DockLayout` varsayılan düzenine döner. Bu bilinçlidir: değişmiş bir biçim yarım yüklenmemelidir.

## Değer

`1` sayısı. Yalnızca ağaç biçimi eski verinin okunamayacağı kadar değişirse değişir.

## Örnek

```ts
import { LAYOUT_V, restoreLayout, serialize } from "march/app-ui";

const json = JSON.stringify(serialize(layout)); // { v: 1, seq, max, root }

const raw = JSON.parse(json);
if (raw.v !== LAYOUT_V) {
  console.warn("saved layout is from another version, using the default");
}
const again = restoreLayout(raw, panelDefs); // null when the version does not match
```

## Sık yapılan hatalar

- Kendi düzenlerinde `v: 1`'i elle yazmak: biçimi izlemesi için `LAYOUT_V` ya da `fromTree` kullan.
- Dönüştürme beklemek: başka sürümler çevrilmez, atılır.
