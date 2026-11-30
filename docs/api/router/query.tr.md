`query` geçerli adresin sorgu metnini tutan reaktif bir nesnedir: `?tab=2&tag=a&tag=b` şu şekilde okunur:
`{ tab: "2", tag: ["a", "b"] }`. Çağırdığın hesaplanmış bir değerdir (`query()`); sorgu değişince sayfalar güncellenir.

## Ne zaman kullanılır

- Filtreler, arama metni, sıralama, geçerli sekme ya da sayfa numarası; yenilemeye dayanması ve bağlantı olarak
  paylaşılması gereken her şey: sorguda tut ve **query()** ile oku.
- Yazmak: `setQuery({ tab: "3" })`. Tek anahtarı sinyal benzeri okuyucu/yazıcı olarak: `queryParam("tab", "1")`.
- Yolun parçaları (`/users/42`): `params()`.

## Nasıl çalışır

Sorgu metni `URLSearchParams` ile ayrıştırılır. Her değer **metindir**; bir kez geçen anahtar metin, tekrar eden anahtar
sırayla metin dizisi olur. Değeri olmayan anahtar (`?flag`) `""`'dir. Olmayan anahtar `undefined`'dır; kendi varsayılanını
ver (`query().tab ?? "1"`). Adres `navigate`, `setQuery`, bağlantılar ya da Geri ile değişince güncellenir. Aynı değerler
sayfanın `props.query`'sinde ve koruyucularda `to.query`'de bulunur (orada tekrar eden anahtarın yalnızca son değeri).
`~` ile başlayan anahtarlar adlandırılmış outlet'lere aittir (`?~aside=/users/7`) ve burada da görünür.

## Örnek

```tsx
import { query, setQuery } from "march/router";

function Results() {
  // "?q=cats&page=2"; the address is the single source of truth
  const q = () => (query().q as string | undefined) ?? "";
  const page = () => Number(query().page ?? 1);
  return <div>
    <input value={q()} on:input={(e: Event) => setQuery({ q: (e.target as HTMLInputElement).value, page: null })} />
    <button on:click={() => setQuery({ page: page() + 1 })}>Next page ({() => page() + 1})</button>
  </div>;
}
```

## Sık yapılan hatalar

- Değeri sayı ya da boolean sanmak: hepsi metindir; dönüştür.
- Her zaman metin varsaymak: tekrar eden anahtar dizidir (`query().tag`); `Array.isArray` ile kontrol et.
- Nesneyi değiştirmeye çalışmak: her değişimde yeni, salt okunur bir görüntüdür. `setQuery` ile yaz.
