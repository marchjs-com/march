`setQuery(values, options?)`, sayfadan ayrılmadan geçerli adresin sorgu dizesini (`?sort=price&page=2`) değiştirir.
Değerlerini mevcut olanla birleştirir; yani `page`'i değiştirirsin, `sort`'a dokunmazsın. Durum URL'de olduğu için sayfa
yenilenince kaybolmaz, paylaşılabilir ve geri/ileri ile uyumludur. `query()` ya da `queryParam()` okuyan her şey güncellenir.

## Ne zaman kullanılır

- Filtreler, sıralama, sayfa numarası, arama metni, seçili sekme: kişinin yer imine ekleyebileceği ya da paylaşabileceği
  her ekran durumu.
- Yalnızca tek parametre: `queryParam("tab")` ve `.set()` daha kısadır.
- Başka bir yola gitmek: `navigate()`.
- Kimsenin linklemeyeceği durum: sinyal.

## Nasıl çalışır

Geçerli sorgu dizesini okur, `values` içindeki her girdiyi uygular ve aynı yola yeni sorguyla gider
(`navigate(path + "?" + …, { replace, force: true })`). `force: true`, yol değişmese de gezinmenin çalışması demektir.
Ayrılma koruyucuları (`beforeLeave`) yine geçerlidir.

- Her anahtar için önce eski değerler silinir, sonra yenileri eklenir.
- `null`, `undefined`, `""` ya da boş dizi anahtarı **siler**.
- Dizi, anahtarı birkaç kez ekler (`{ tag: ["a", "b"] }` → `?tag=a&tag=b`); diğer değerler `String` ile çevrilir.
- Anılmayan anahtarlar olduğu gibi kalır; ancak `#hash` bu çağrıda taşınmaz.
- Gezinme bitince çözülen bir promise döndürür.

## Parametreler

- `values` — `Record<string, unknown>`: ayarlanacak ya da silinecek anahtarlar.
- `options.replace` — varsayılan **`true`**: geçerli geçmiş kaydı değiştirilir; böylece arama kutusuna yazmak geri
  düğmesini doldurmaz. Yeni kayıt eklemek için `false` ver (kişinin geri dönmek isteyebileceği sayfa değişimi).

## Dönüş değeri

`Promise<void>`.

## Örnek

```tsx
import { query, setQuery } from "march/router";

export default function Products() {
  return (
    <div>
      <input
        placeholder="Search"
        value={(query().q as string) ?? ""}
        on:input={(e) => setQuery({ q: e.currentTarget.value, page: null })}
      />
      <button on:click={() => setQuery({ page: Number(query().page ?? 1) + 1 }, { replace: false })}>Next page</button>
    </div>
  );
}
```

## Sık yapılan hatalar

- Diğer parametrelerin silinmesini beklemek: `null` vermedikçe kalırlar.
- Nesne saklamak: değerler `String` ile çevrilir; kendin kodla.
- `createRouter()` çağrılmadan kullanmak.
