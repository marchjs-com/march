`route()`, yönlendiricinin geçerli eşleşmesini döndürür: adrese uyan rota tanımı, parametreleri, yol ve birleştirilmiş
`meta`. Reaktif bir fonksiyondur; JSX, `computed` ya da etki içinde okuduğun kod gezinmeyle birlikte güncellenir.
Yönlendirici henüz bir şey eşleştirmediyse ya da hiçbir rota uymuyorsa ("bulunamadı") `null` döner.

## Ne zaman kullanılır

- Hangi rotanın aktif olduğunu bilmesi gereken bir yerleşim ya da kabuk: menü öğesini vurgulamak, ekmek kırıntısı
  göstermek, rotanın `meta` değerini okumak (`meta.title`, `meta.requiresLogin`).
- Yalnızca parametreler ya da sorgu: `params()` ve `query()` daha kısadır ve her zaman nesne döner (`null` olmaz).
- Her değişiklikte geri çağrı çalıştırmak: `onRouteChange(fn)`.
- Sayfanın hâlâ yüklenip yüklenmediği: `navigating()`.

## Nasıl çalışır

`route`, yönlendiricinin iç sinyali üzerinde sade bir fonksiyondur; kendi durumunu tutmaz. Eşleşme, bağlantıya tıklandığı
anda değil gezinme bittiğinde (yeni sayfa hazır, koruyucular geçti) değişir; yani yarım kalmış bir durum görmezsin.
Dönen `Match` şunları içerir:

- `route` — derlenmiş rota tanımı (`"/users/:id"` gibi `pattern`, `meta`, `title`, `keep` …).
- `params` — kalıba yerleşen değerler (`{ id: "42" }`), hepsi string.
- `path` — eşleşen somut yol (`"/users/42"`); taban yol ve sorgu içermez.
- `meta` — rotanın `meta` değeri ile sayfa modülünün kendi `meta` dışa aktarımının birleşimi.

## Dönüş değeri

`Match | null`.

## Örnek

```tsx
import { route } from "march/router";

export function Breadcrumb() {
  // the function child is read in a live region, so the text follows every navigation
  return (
    <nav aria-label="Breadcrumb">
      {() => String(route()?.meta.section ?? "Home")} / {() => route()?.path ?? ""}
    </nav>
  );
}
```

## Sık yapılan hatalar

- Her zaman dolu sanmak: `null` durumunu (ilk yükleme, bulunamadı sayfası) denetle.
- Bileşen gövdesinde bir kez okuyup güncelleme beklemek: bileşen bir kez çalışır; `route()` değerini JSX, `computed`
  ya da etki içinde oku.
- `path` değerini kalıpla karşılaştırmak: `path` somut adrestir; kalıp `route()?.route.pattern` içindedir.
