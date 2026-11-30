`readonly(node)` bir store düğümünün okunabilir (ve her zamanki gibi izlenebilir) ama yazılamaz bir görünümünü döndürür:
bu görünüm üzerinden yapılan her atama ya da `delete` `TypeError` fırlatır. Yalnızca veriyi gösteren ya da inceleyen
koda verin.

## Ne zaman kullanılır

- Bir modülden ya da bileşenden durumu, onu değiştirmemesi gereken koda açmak: `readonly(app.settings)` dışa aktarın,
  yazılabilir store'u özel tutun.
- Store'u yalnızca okuması gereken bir alt bileşene ya da eklentiye geçirmek.
- Hiç değişmeyen dondurulmuş bir kopya: `snapshot`. `readonly` canlı bir görünümdür; orijinal üzerinden yapılan sonraki
  değişiklikleri okumalar yine görür.

## Nasıl çalışır

`readonly(node)` düğümü bir `Proxy` ile sarar:

- **Okumalar** gerçek store düğümüne gider; yani izlenir: `view.count` okuyan bir bileşen, sahip `count`'u değiştirince
  yeniden çizilir. İç içe store nesneleri ve dizileri de salt okunur görünüm olarak döner; `view.cart.items[0].qty = 1`
  de hata fırlatır.
- **Yazmalar** (`view.x = 1`) ve **silmeler** (`delete view.x`) `TypeError: March: store is read-only here (tried to set
  "x")` fırlatır.
- Dizi değiştiricileri (`push`, `pop`, `shift`, `unshift`, `splice`, `sort`, `reverse`, `fill`, `copyWithin`) görünümdeki
  bir dizide çağrılırsa onlar da `TypeError` fırlatır, çünkü store'a doğrudan yazarlardı; onları orijinal store üzerinde çağırın.
- Aynı düğüm her zaman aynı görünüm nesnesini verir (alttaki nesneye göre bir önbellek), yani
  `readonly(a) === readonly(a)`.

Kendi kodunuzdaki hatalara karşı bir korumadır, güvenlik sınırı değildir: orijinal store'u tutan yazabilir ve görünüm
doğrudan ona okur.

## Parametreler ve dönüş değeri

- `node`: bir store ya da onun iç içe nesnesi veya dizisi.
- `Readonly<T>` döndürür: aynı şekil, salt okunur özelliklerle türlenir; TypeScript yazmaları derleme zamanında da
  reddeder.

## Örnek

```tsx
import { store, readonly } from "march/store";

const state = store({ user: { name: "Ada", roles: ["admin"] }, count: 0 });

// The module keeps `state` private and exports only a read-only view
export const view = readonly(state);
export const increment = () => { state.count++; };

function Counter() {
  // Reads are reactive; this updates when increment() runs
  return <button on:click={increment}>{view.count} kez tıklandı</button>;
}

// view.count = 5;           // compile error, and TypeError at runtime
```

## Sık yapılan hatalar

- Onu kopya sanmak: canlıdır. Dondurulmuş kopya için `snapshot` kullanın.
- Görünümdeki bir dizide değiştirici çağırmak (`view.list.sort()` yerinde sıralar): hata fırlatır; önce kopyalayın
  (`[...view.list].sort()`) ya da orijinal store üzerinde çağırın.
- Store'a ait olmayan düz bir nesnede `readonly` çağırmak: sarılır ama okunacak reaktivite yoktur.
