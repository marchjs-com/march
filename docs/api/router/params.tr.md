`params()` geçerli URL'nin rotanın yer tutucularına doldurduğu değerleri döndürür: `/users/:id` ile eşleşen `/users/42`
adresinde `{ id: "42" }` verir. Reaktif bir fonksiyondur; bu yüzden onu okuyan sayfa adres değişince güncellenir.

## Ne zaman kullanılır

- Adresteki kimliğe (ya da slug'a, jokere) ihtiyaç duyan bir sayfa ya da düzenin içinde: **params()**.
- Rotayı yönlendirici çizdiğinde sayfa bileşeni aynı değerleri `props.params` olarak da alır; `params()` onlara prop
  aktarmadan daha derindeki bileşenlerden ulaşır.
- Sorgu metni değerleri (`?tab=2`): `query()` ya da `queryParam()`.

## Nasıl çalışır

Geçerli eşleşmenin `params`'ını okur; rota eşleşmiyorsa (ya da ilk gezinmeden önce) `{}` döndürür. Değerler her zaman
**metindir** ve yüzde-kaçışlardan çözülmüştür; sayıya kendin çevir. URL'de olmayan isteğe bağlı param yoktur. `*rest`
joker kalanını eğik çizgilerle verir (`"guide/intro"`). Çağrı bir sinyal okuduğundan JSX'te, `computed`'da ya da etkide
kullanmak ona abone olur. Varsayılan olarak paramlar değişince yeni sayfa örneği kurulur; tek örneği korumak ve
`params()`'a tepki vermesini istiyorsan (arama sayfası, belge görüntüleyici) rotaya `keep: true` ver.

## Örnek

```tsx
import { params } from "march/router";

export default function UserPage() {
  // numbers are strings in the URL: convert where you need a number
  const id = () => Number(params().id);
  const user = resource(() => api.user(id()));
  return <h1>{() => user()?.name ?? `User ${params().id}`}</h1>;
}
```

## Sık yapılan hatalar

- En üstte bir kez ayrıştırıp (`const { id } = params()`) `keep` edilmiş sayfada güncelleme beklemek: `params()`'ı
  reaktif kısımda çağır.
- `params().id === 42` karşılaştırması: değer `"42"`'dir.
