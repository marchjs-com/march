`describeFilter(col, value)` bir süzgeci kişinin okuyabileceği kısa metne çevirir: `10 – 50`, `≥ 10`, `Open, Late`,
`“ada”`. `<Table>` bunu araç çubuğunun altındaki kaldırılabilir çiplerde gösterir ("Price: 10 – 50"). Etkin süzgeçleri
kendiniz gösterecekseniz, örneğin bir özet satırında ya da ipucunda, kullanın.

## Ne zaman kullanılır

- Süzgeç değerini sözcüklerle göstermek: **describeFilter**.
- Hangi süzgeçlerin açık olduğunu sütun etiketleriyle listelemek: `table.activeFilters()` zaten `{ key, label, value, text }`
  döndürür; `text` bu fonksiyondan gelir.
- Süzgecin açık olup olmadığı: `isEmptyFilter()`.

## Parametreler

- `col` - sütun ya da `filter` (tür) ve `options` içeren herhangi bir nesne. Türe göre ifade değişir.
- `value` - süzgeç değeri; boş olmamalıdır (önce `isEmptyFilter` ile denetleyin).

## Dönüş değeri

Türe göre bir metin:

- `range` ve `dateRange`: iki uç da varsa `a – b` (en çizgisi); yalnız alt sınır varsa `≥ a`; yalnız üst sınır varsa `≤ b`.
  Aralık anahtarları `min` / `max`, tarih aralığı anahtarları `from` / `to`.
- `select`: seçilen seçeneklerin etiketleri, virgülle birleştirilmiş. Seçenekler arasında olmayan değer olduğu gibi gösterilir.
- `bool`: "Yes" ya da "No" (çevrilmiş).
- diğer her şey (metin): metin, kıvrık tırnaklar içinde, örneğin `“ada”`.

## Örnek

```ts
import { describeFilter } from "march/table";

describeFilter({ filter: "range" }, { min: 10, max: 50 });        // "10 – 50"
describeFilter({ filter: "range" }, { min: 10 });                 // "≥ 10"
describeFilter({ filter: "dateRange" }, { to: "2025-12-31" });    // "≤ 2025-12-31"
describeFilter({ filter: "bool" }, true);                         // "Yes"
describeFilter({ filter: "select", options: [{ value: "o", label: "Open" }, { value: "l", label: "Late" }] }, ["o", "l"]); // "Open, Late"
describeFilter({ filter: "text" }, "ada");                        // "“ada”"
```

## Sık yapılan hatalar

- Boş değerle çağırmak: uçsuz aralık "≤ undefined" yazar. Boş süzgeçleri atlayın.
- Yerelleştirilmiş tarih beklemek: aralık uçları saklandığı gibi (ISO tarih metni) yazılır; gerekiyorsa kendiniz biçimleyin.
