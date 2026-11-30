`validateRecords(list, fields)`, kayıt (nesne) listesini bir alt şemaya göre denetler ve **ilk** sorunu okunur bir cümle olarak
söyler; her şey geçerliyse `null` döndürür. `records` alan türünün arkasındaki denetimdir (her satırın, adı ve URL'si olan bir
kargo gibi nesne olduğu tablo benzeri `RecordListEditor`); form dışındaki veriye de aynı denetimi uygulayabilesiniz diye
dışa açılmıştır.

## Ne zaman kullanılır

- Nesne listesi (kargo firmaları, sipariş satırları, kişiler) düzenliyor ya da içe aktarıyorsunuz ve üstünde göstermek için
  tek bir mesaj gerekiyor: **validateRecords**.
- Formun içinde `"records"` türünde şema alanı: gerekmez; form doğrulamanın parçası olarak onu kendisi çağırır.
- Tek bir nesneyi doğrulamak: her alanın tüm hatalarını döndüren şemanın kendi `validate`'i (`schema.validate(values)`).
- Her satırın her hatası lazım: satırlar üzerinde kendiniz `schema.validate(row)` ile dönün.

## Nasıl çalışır

`fields`, **tek bir satırın** şemasıdır: bir şema tanım nesnesi (`{ name: { type: "text", required: true }, url: "url" }`)
ya da bir `schema()`; tanım her çağrıda şemaya çevrilir, sık çağıracaksanız bir kez `schema()` kurun. Her satır sırayla (`null`
/ `undefined` satır `{}` sayılır) şemaya göre doğrulanır. Başarısız olan ilk satırda o satırın ilk hatası alınır ve şu döner:

`Row 2: Tracking URL: Enter a valid https:// address`

yani 1'den başlayan satır numarası, alanın **etiketi** (yoksa adı) ve mesaj; çevrilebilir ``t`Row ${n}: ${label}: ${message}` `` şablonuyla birleştirilir. İlk bozuk satırdan sonraki satırlara bakılmaz. Liste için `null` ya da `undefined`
satır yok demektir; sonuç `null`.

## Parametreler

- `list` — kayıtlar ya da `null` / `undefined`.
- `fields` — satır şeması: bir tanım nesnesi ya da bir şema.

## Dönüş değeri

Bir metin (ilk sorun) ya da her satır geçerliyse `null`.

## Örnek

```tsx
import { validateRecords } from "march/ui";
import { schema } from "march/schema";

const Carrier = schema({
  name: { type: "text", required: true, label: "Name" },
  url: { type: "url", label: "Tracking URL" },
});

export function CarrierImport(props: { rows: { name: string; url?: string }[]; onConfirm(): void }) {
  // a live message: re-evaluated whenever props.rows changes
  const problem = () => validateRecords(props.rows, Carrier);
  return <div>
    {() => problem() && <p role="alert" class="error">{problem()}</p>}
    <button disabled={() => problem() !== null} on:click={props.onConfirm}>Import {() => props.rows.length} carriers</button>
  </div>;
}
// validateRecords([{ name: "DHL" }, { name: "" }], Carrier) === "Row 2: Name: This field is required"
```

## Sık yapılan hatalar

- `null`'ı başarısızlık saymak: `null` geçerli demektir.
- Satır şeması yerine tüm nesne şemasını vermek: `fields` listeyi değil tek bir kaydı tanımlar.
- Tüm hataları beklemek: yalnızca ilki döner; alan ayrıntıları için şemayı kullanın.
- Sıfırdan sayanlara "Row 1" göstermek: satırlar 1'den numaralanır.
