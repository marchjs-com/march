`memoryHistory(start = "/")` yalnızca bellekte yaşayan bir adres listesi oluşturur. `createRouter`'a verirsen o
yönlendirici kendi özel "adres çubuğuyla" çalışır: bağlantılar ve `navigate()` her zamanki gibi davranır, `back()`
listeyi gezer; ama gerçek sayfanın adresine, başlığına, kaydırma konumuna ve Geri düğmesine hiç dokunulmaz.

## Ne zaman kullanılır

- Sayfa olmayan bir şeyin içindeki yönlendirici: editördeki önizleme paneli, başka uygulamaya gömülü bileşen, korumalı
  iframe, yalıtılmış demo.
- Tarayıcı adresi olmadan yönlendirme testleri.
- Normal uygulama için değil: yer imi konamaz, paylaşılamaz, yenilemeye dayanmaz. Varsayılan `history` kipini kullan.

## Nasıl çalışır

Yönlendiricinin tarayıcıdan beklediği biçimde (`location`, `state`, `pushState`, `replaceState`, `back`) bir nesne
döndürür; kayıtlar bir dizide tutulur. Yönlendirici rotaları hash kipindeki gibi `#/path` olarak yazar; yani taban yol
devreye girmez. `pushState` geçerli kaydın ilerisindekileri atar (tarayıcı gibi), `replaceState` geçerliyi ezer,
`back()` bir adım geri gider ve yönlendiriciye `popstate` gibi eşzamansız haber verir. İlk kayıtta `back()` bir şey
yapmaz. İleri yoktur. Bellek geçmişli yönlendirici belge başlığına, head'e ve saklanan kaydırma konumuna da dokunmaz.
Kendi modülünde durur; hiç içe aktarmayan uygulamalar onu taşımaz.

## Örnek

```tsx
import { render } from "march";
import { createRouter, Router, Link, memoryHistory } from "march/router";

// a mini app inside a card: its navigation never changes the page's URL
createRouter({
  history: memoryHistory("/inbox"),
  routes: { "/inbox": () => import("./inbox.tsx"), "/mail/:id": () => import("./mail.tsx") },
});

render(() => <div class="card"><Link href="/inbox">Inbox</Link><Router /></div>, document.getElementById("widget")!);
```

## Sık yapılan hatalar

- İki yönlendirici oluşturmak: sayfa başına tek yönlendirici vardır, ikincisi birincinin yerini alır; bu yüzden bir
  bileşenin yönlendirici ile sayfanın kendi yönlendiricisi bir arada olamaz.
- Tarayıcı Geri düğmesinin onunla çalışmasını beklemek: yalnızca yönlendiricinin `back()`'i çalışır.
