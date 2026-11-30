`CellEditor(table, col, row, idBase, onKey?)`, bir kişi tablo hücresini düzenlerken hücrede beliren küçük satır içi
düzenleyiciyi kurar: sütun türüne uygun girdi, altında doğrulama iletisi, kaydetmek için Enter, vazgeçmek için Escape. Bir
yapı taşıdır: sütunda `editable: true` varsa `<Table>` ve `DataGrid` onu sizin yerinize çağırır. Yalnızca tablo hücrelerini
kendiniz çizip aynı düzenleme davranışını istiyorsanız kullanırsınız.

## Ne zaman kullanılır

- Sıradan düzenlenebilir tablo: sütunda `editable: true`, tabloda `onEdit` ayarlayın; bunu çağırmayın.
- `createTable()` durumunun üstünde kendi ızgaranız ya da hücre çizicinizi yazıyor ve tablonun kullandığı düzenleyiciyi
  istiyorsanız: **CellEditor**.
- Tek başına form alanı: form girdilerini (`TextInput`, `NumberInput`, `Select`…) ya da şemalı bir `Form` kullanın.

## Parametreler

- `table` — `createTable()` durumu. Düzenleyici `table.editing()`'i (taslak değer, hata, `saving`) okur ve `table.setDraft`,
  `table.commitEdit`, `table.cancelEdit`'i çağırır. Önce `table.startEdit(row, key)` ile bir düzenleme başlatın.
- `col` — düzenlenen normalleştirilmiş sütun. Türü denetimi belirler: `options`'lı sütun `Select`, `type: "bool"`
  `Checkbox`, `number`, `int`, `money` ve `percent` `NumberInput` (`int` için tam sayı), `date` `DatePicker` (ilk kullanımda
  yüklenir), geri kalan her şey `TextInput` alır; `email`, `url`, `color` ve `time` için uygun girdi türüyle.
- `row` — düzenlenen satır (denetimin kimliğini üretmek için).
- `idBase` — denetim kimliğinin öneki, genelde tablonun kimliği; böylece kimlikler benzersiz kalır.
- `onKey` — her tuşu önce gören isteğe bağlı `(event) => void`. Bir tuşu devralmak için içinde `event.preventDefault()`
  çağırın (`DataGrid` bunu Tab kaydedip ilerlesin diye kullanır).

## Dönüş değeri

Bir `div.m-table-edit` öğesi. Girdisine eklendikten bir tık sonra odaklanır, `table.editing().error` iletisini form alanı
aracılığıyla denetimin altında gösterir ve `saving` true iken denetimi devre dışı bırakır. İçindeki tuş basışları ızgaraya
kabarmaz; yani oklar hücre odağını değil metin imlecini oynatır.

## Kaydetme nasıl çalışır

Enter `table.commitEdit()` çağırır. Taslağı doğrular (tablonun `schema`'sı varsa şemanın `validateField`'ı, ardından sütunun
`validate`'i), dönüştürür (şema ayrıştırır; şemasız, `type: "number"` sütunun metni sayıya çevrilir), sonra
`onEdit(row, key, value)` çağırır. Doğrulama başarısız olursa ya da `onEdit` hata fırlatırsa düzenleyici iletiyle açık
kalır. Başarıda kapanır. Escape `table.cancelEdit()` çağırır.

## Örnek

```tsx
import { createTable, CellEditor } from "march/table";

type Item = { id: number; name: string; qty: number };
const table = createTable<Item>({
  rows: [{ id: 1, name: "Pen", qty: 10 }],
  columns: [{ key: "name", editable: true }, { key: "qty", type: "int", editable: true }],
  onEdit: async (row, key, value) => { await api.patch(row.id, { [key]: value }); },
});

// a hand-made cell: show the text, or the editor while this cell is being edited
const cell = (row: Item, key: "name" | "qty") => {
  const col = table.column(key)!;
  return () => {
    const e = table.editing();
    return e && e.id === table.idOf(row) && e.key === key
      ? CellEditor(table, col, row, table.id)
      : <span on:dblclick={() => table.startEdit(row, key)}>{table.format(row, col)}</span>;
  };
};
```

## Sık yapılan hatalar

- `table.startEdit()` olmadan `CellEditor` çağırmak: taslak yoktur ve düzenleyici boş bir denetim gösterir.
- Her hücre için sürekli oluşturmak: yalnızca `table.editing()`'in eşleştiği tek hücre için çizin.
- Değişikliklerin odak kaybında kaydedileceğini sanmak: yalnızca Enter (ya da kendi `table.commitEdit()` çağrınız) kaydeder.
