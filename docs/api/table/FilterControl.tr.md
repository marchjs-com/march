`FilterControl(table, col)` bir sütun için süzgeç girdisini kurar: sütunun süzgeç türüne uyan denetim, tablonun süzgeç
durumuna bağlı. Aralık süzgeci iki sayı alanı (Min, Max), tarih aralığı iki tarih seçici (From, To), bool süzgeci Yes / No
seçimi, select süzgeci bir onay kutusu grubu (ya da tek select), metin süzgeci bir arama alanı alır. `<Table>`'ın Süzgeçler
menüsü bundan oluşur; `DataGrid` de kullanır.

## Ne zaman kullanılır

- Sıradan tablo: sütunlara `filter: "range"` (vb.) yazın; araç çubuğunun Süzgeçler menüsü bunu sizin yerinize kullanır.
- Tablonun araç çubuğunun dışında kendi süzgeç çubuğunuz ya da kenar paneliniz: her sütun için bir **FilterControl** kurup
  istediğiniz yere koyun.
- Beş türden hiçbirine uymayan süzgeç: kendi denetiminizi yazın ve `table.setFilter(key, value)` çağırın.

## Parametreler

- `table` — `createTable()` durumu. Denetim `table.filters()[col.key]`'i okur ve `table.setFilter(key, value)` ile yazar.
  Boş değer süzgeci kaldırır ve tabloyu 1. sayfaya döndürür.
- `col` — normalleştirilmiş sütun (`table.column(key)`). `filter` türü denetimi seçer; `label` denetimi adlandırır; `options`
  ve `filterMultiple` select türünü şekillendirir.

## Dönüş değeri

Sütun etiketi `<legend>` olan bir `<fieldset class="m-table-filter m-table-filter--{tür}" data-filter="{key}">`; böylece
ekran okuyucular grubu duyurur. İçerik türe göre:

- `range`: iki sayı alanı, Min ve Max. Değer biçimi `{ min, max }`; ikisi de boş olabilir.
- `dateRange`: iki tarih seçici, From ve To (takvim ilk gösterilişte yüklenir). Biçim `{ from, to }`.
- `bool`: Yes ve No seçenekli, "All" yer tutuculu bir select. Değer `true` ya da `false`.
- `select`: seçenekler için onay kutuları (`table.filterOptions(key)`: sütunun `options`'ı, yoksa satırlardaki farklı
  değerler). `filterMultiple: false` ile tek select. Değer: seçilen değerlerin dizisi.
- metin (geri kalan): bir arama girdisi. Değer: metin.

Denetimler süzgeç durumunu izler; bu yüzden bir süzgeci başka yerde temizlemek (çip, "Clear all") onları sıfırlar.

## Örnek

```tsx
import { createTable, FilterControl, Table } from "march/table";

const table = createTable({
  rows: products,
  columns: [
    { key: "name", filter: "text" },
    { key: "price", filter: "range" },
    { key: "category", filter: "select", options: ["tools", "toys"] },
  ],
});

// a filter sidebar of our own; the table below has its toolbar turned off
export default () => (
  <div class="shop">
    <aside>
      {table.allColumns().filter((c) => c.filter).map((c) => FilterControl(table, c))}
    </aside>
    <Table table={table} toolbar={false} />
  </div>
);
```

## Sık yapılan hatalar

- `filter`'ı olmayan sütun vermek: metin süzgeci çizer; önce sütuna `filter` yazın.
- Sunucu tablosunda select süzgecinin tüm olası değerleri listeleyeceğini sanmak: `options` yoksa şimdiye dek yüklenen
  satırların değerlerini listeler. Sunucu verisi için `options` verin.
- Aynı sütun için hem bu denetimi hem araç çubuğunun Süzgeçler menüsünü göstermek: ikisi de çalışır ama bir süzgeç için
  iki denetim kafa karıştırır; araç çubuğunu kapatın ya da birini seçin.
