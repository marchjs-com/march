`column(input)`, tek bir tablo sütunu için yazdığınız her şeyi tablonun çalıştığı tam, normalleştirilmiş sütuna çevirir.
Sütunu yalnızca bir anahtar (`"name"`), bir nesne (`{ key: "price", format: ["money", "USD"] }`) ya da `schema.columns()`
girdisi olarak tarif edebilirsiniz; tablo ise her birinin bir etikete, hizalamaya, sıralama bayrağına vb. sahip olmasını
ister. `column()` bunları doldurur. `createTable()` onu her sütun için çağırır; bu yüzden uygulama kodunda nadiren kendiniz
çağırırsınız. Testlerde, özel çizicilerde ve sütunları programla kurup sonucu görmek istediğinizde işe yarar.

## Ne zaman kullanılır

- Tablo için sütun bildirmek: `columns` içine anahtar ya da nesne yazın; `column()` çağırmanız gerekmez.
- Varsayılanlar uygulandıktan sonra bir sütunun neye benzeyeceğini (etiket, hizalama, sıralanabilirlik) görmek: **column**.
- Çalışan bir tablonun sütununa bakmak: `table.column(key)` (zaten normalleştirilmiş).

## Parametreler

`input` bir anahtar metni, bir `Column` nesnesi ya da bir şema sütunudur. Nesnede ayarlayabileceğiniz alanlar:

- Kimlik ve içerik: `key` (satırın alanı; hesaplanan sütunlar için herhangi bir metin), `label`, `value(row)` (`row[key]`
  yerine ham değer), `format` (`(value, row) => metin` fonksiyonu, `"date"` gibi bir pipe adı ya da `["money", "EUR"]` gibi
  `[pipe, ...args]`), `render(row)` (özel hücre içeriği; `format`'a üstün gelir), `headerRender()`.
- Sıralama ve arama: `sortable`, `sortValue(row)`, `searchable`, `searchValue(row)`.
- Süzme: `filter` (`"text"`, `"range"`, `"dateRange"`, `"select"`, `"bool"`; `true` `"text"` demektir), `options` (select
  süzgecinin seçenekleri ve değerler için gösterilen etiketler), `filterMultiple` (select süzgeci: onay kutuları ya da tek
  seçim için `false`), `filterValue(row)`, `filterFn(row, value)` (kendi koşulunuz).
- Yerleşim: `align` (`"start"`, `"center"`, `"end"`), `width`, `minWidth`, `maxWidth`, `pin` (`"left"` / `"right"`), `hidden`,
  `resizable`, `cellClass`, `headerClass`.
- Düzenleme ve dışa aktarım: `editable`, `type` (satır içi düzenleyicinin kullandığı girdi: `"number"`, `"int"`, `"date"`,
  `"bool"`, `"email"`…), `validate(value, row)`, `export` (`false` CSV ve JSON'dan çıkarır), `exportValue(row)`.

## Dönüş değeri

Alanlarınızı koruyan ve ayarlamadıklarınızı şöyle dolduran normalleştirilmiş bir `TableColumn`:

- `label` — anahtarın başlık biçimi (`unitPrice` → "Unit price").
- `sortable` — `key` ya da `sortValue` varsa true.
- `searchable` — `key` varsa ve süzgeç `"range"` ya da `"dateRange"` değilse true.
- `minWidth` — 48.
- `filter` — `true` `"text"` olur; hiçbiri `null` olur.
- `align` — sayı benzeri türler (`number`, `int`, `money`, `percent`, `date`, `datetime`, `time`, `bytes`, `duration`…), sayısal
  `format` pipe'ları ve `range` / `dateRange` süzgeçleri için `"end"`; aksi halde `"start"`. Sayılar böylece son
  basamaklarında hizalanır.

## Örnek

```ts
import { column } from "march/table";

column("unitPrice");
// { key: "unitPrice", label: "Unit price", sortable: true, searchable: true, minWidth: 48, align: "start", filter: null }

column({ key: "price", format: ["money", "USD"], filter: "range" });
// align "end" (range filter), searchable false (a range filter is not a text match)

// a computed column: the key is only a name, `value` reads the cell, `sortValue` decides the order
column({ key: "fullName", label: "Name", value: (p) => `${p.first} ${p.last}`, sortValue: (p) => p.last });
```

## Sık yapılan hatalar

- Hem `format` hem `render` yazıp ikisinin de çalışmasını beklemek: hücrede ve kartta `render` kazanır; `format`, biçimli
  değer istediğinizde CSV ve JSON dışa aktarımının kullandığıdır.
- Çok sayıda farklı değeri olan veride `options`'sız `select` süzgeci: seçenekler yüklü satırlardan toplanır (en çok 200);
  tam ve etiketli liste için `options` verin.
- Noktalı anahtarlar (`"user.name"`): anahtar tek bir özellik adı olarak okunur. `value: (row) => row.user.name` kullanın.
