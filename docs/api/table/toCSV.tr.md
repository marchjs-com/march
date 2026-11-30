`toCSV(rows, columns, options?)` satırları bir CSV dosyasının metnine çevirir; hangi alanların, hangi sırayla ve hangi
başlıkla gireceğine bir tablonun sütun tanımlarıyla karar verir. Sonuç, indirebileceğiniz, kopyalayabileceğiniz ya da
sunucuya gönderebileceğiniz bir metindir. Değerler RFC 4180 kurallarıyla tırnaklanır ve tablo programı formül enjeksiyonuna
karşı güvenli hale getirilir (bkz. `csvField`). Tablo aynısını `table.toCSV()` ve `table.exportCSV()` ile sunar; satırlarınız
ve sütunlarınız var ama çalışan tablonuz yoksa bu fonksiyonu kullanın.

## Ne zaman kullanılır

- Elinizdeki satırları (rapor, API sonucu) sütun tanımlarıyla dışa aktarmak: **toCSV**.
- `<Table>`'ın gösterdiğini dışa aktarmak: araç çubuğunun Dışa aktar menüsü ya da `table.exportCSV()` (dosyayı da indirir).
- CSV yerine JSON: `toJSON()`.
- Yalnızca tek hücre: `csvField()`.

## Parametreler

- `rows` - dışa aktarılacak satırlar.
- `columns` - sütun tanımları. `export: false` olmayan her sütun dahil edilir ve bir `key` ya da `exportValue` gerekir.
  Başlık sütunun `label`'ı, yoksa `key`'idir.
- `options`:
  - `header` - başlık satırını yaz (varsayılan `true`).
  - `separator` - sütun ayırıcı (varsayılan `","`).
  - `eol` - satır sonu (varsayılan `"\r\n"`). Son satırdan sonra satır sonu eklenmez.
  - `bom` - Excel UTF-8'i doğru okusun diye dosyayı bayt sırası işaretiyle başlat (varsayılan `false`; `table.exportCSV()`
    açar).
  - `safe` - `=`, `+`, `-`, `@` ile başlayan metnin formül olarak çalışmasını engelle (varsayılan `true`).
  - `formatted` - her hücre için ham değer yerine `format(row, col)` kullan (varsayılan `false`).
  - `format` - `formatted` true iken kullanılan biçimleyici. Varsayılanı aynı ham dönüştürmedir; etiket, "Yes" / "No" ve
    biçimli tarih için tablonun `formatValue`'sunu verin.

Sütunun `exportValue(row)`'u iki kipte de her zaman kazanır.

## Dönüş değeri

CSV metni: başlık satırı, sonra her satır için bir satır. Ham değerler basitçe dönüştürülür: `null` boş olur, `Date` ISO
metni olur, dizi `"; "` ile birleşir, nesne JSON olur.

## Örnek

```ts
import { toCSV, formatValue } from "march/table";

const people = [
  { name: "Ada", city: "London", joined: new Date("2020-03-01"), tags: ["admin", "dev"] },
  { name: "Smith, John", city: "Paris", joined: null, tags: [] },
];
const columns = [
  { key: "name", label: "Name" },
  { key: "joined", label: "Joined" },
  { key: "tags", label: "Tags" },
  { key: "id", label: "Internal id", export: false },     // left out
];

toCSV(people, columns);
// Name,Joined,Tags\r\nAda,2020-03-01T00:00:00.000Z,admin; dev\r\n"Smith, John",,

toCSV(people, columns, { separator: ";", bom: true, formatted: true, format: formatValue });
```

## Sık yapılan hatalar

- `formatted: true`'nun kendiliğinden biçimleyeceğini sanmak: `format` olmadan ham dönüştürmedir. `formatValue` verin.
- Dosyayı `bom` olmadan Excel'de açmak: aksanlı harfler bozuk görünebilir.
- `eol: "\n"` yapıp `\r\n` bekleyen araçlarda okumak: bilmiyorsanız varsayılanı koruyun.
