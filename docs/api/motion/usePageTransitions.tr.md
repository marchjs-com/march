`usePageTransitions(...variants)` kullanmak istediğin ek sayfa geçiş stillerini kaydeder: tıklanan bağlantıdan açılan bir
daire, dönen bir küp, bir silme, üst üste binen kartlar gibi. Yönlendirici, kullanıcı rotalar arasında gezinirken
rota başına seçtiğin bunlardan birini oynatabilir. Her stil `march/motion`'dan ayrı bir dışa aktarımdır (`circle`, `wipe`,
`stack`, `cube`, `flipPage`, `zoomThrough`, `curtain`, `blinds`, `pixelDissolve`, `morphPage`) ve yalnızca kullandıklarını
kaydedersin; kaydetmediğin stiller paketine girmez.

## Ne zaman kullanılır

- Yerleşik `fade`, `slide` ve `scale` geçişlerinden daha zengin bir sayfa değişimi istiyorsun: varyantları kaydet, sonra
  rotanın `meta.transition` alanında birinin adını yaz.
- Yalnızca solma ya da kayma yetiyorsa: bunu atla; `pageTransitions({ type: "slide" })` yeter.
- Tüm varyantları istiyorsan (galeri ya da demo): on varyantın listesi olan `...PAGE_VARIANTS` ver.
- Henüz olmayan bir stil: kareleri kendin yaz ve `definePageTransition(name, frames)` ile kaydet.

## Nasıl çalışır

Her varyant `{ name, frames }` nesnesidir. `usePageTransitions` her biri için `definePageTransition(name, frames)` çağırır;
böylece `name` geçerli bir `meta.transition` değeri olur. Ayrıca (bir kez) küçük bir koruma kurar: bir geçiş sırasında
"hepsini duraklat" basılırsa geçişin bekleyen anlık görüntü animasyonları iptal edilir; böylece yeni sayfa eski resimde
takılmak yerine hemen görünür.

Yalnızca kayıt görünür bir şey yapmaz. Yönlendirici tarafı da gerekir: `createRouter()` sonrasında başlangıçta bir kez
çağrılan `pageTransitions()` kareleri oynatır. Rota başına seçim:

```
{ path: "/photo/:id", meta: { transition: "circle" } }
```

Geri gidince animasyon tersine oynar. Yerleşik varyantların ayrıntıları:

- `wipe`, `stack`, `cube` ve `flipPage` metin yönünü izler (RTL aynalar).
- `circle` ve `morphPage` işaretçinin en son bastığı yerden (bağlantı ya da kart) başlar; henüz hiç basılmadıysa sayfanın ortasından.
- Her kare bir motor animasyonudur; bu yüzden hız, "hepsini duraklat", ağır çekim ve azaltılmış hareket (anlık geçiş)
  geçerlidir.

## Parametreler

- `...variants` - istediğin sayıda `PageVariant` nesnesi (`{ name, frames }`). Daha sonra yeniden çağırıp ekleyebilirsin.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { createRouter } from "march/router";
import { pageTransitions, usePageTransitions, circle, cube } from "march/motion";

createRouter({
  routes: [
    // The photo page opens as a circle from the thumbnail that was clicked.
    { path: "/photo/:id", load: () => import("./Photo"), meta: { transition: "circle" } },
    { path: "/settings", load: () => import("./Settings"), meta: { transition: "cube" } },
    { path: "/", load: () => import("./Home") },
  ],
});

// Register only the variants the routes use, then turn page transitions on once.
usePageTransitions(circle, cube);
pageTransitions({ type: "fade" }); // the default for routes without meta.transition
```

## Sık yapılan hatalar

- Kaydetmeden `meta.transition` içinde bir varyant adı yazmak: ad bilinmez ve kaymaya düşer.
- `usePageTransitions` çağırıp `pageTransitions()` çağırmamak: hiçbir şey oynamaz.
- "Ne olur ne olmaz" diye hepsini kaydetmek: kaydettiğin her varyant yolladığın koddur. Rotaların kullandıklarını kaydet.
- Kullanıcı azaltılmış hareket istediğinde geçiş beklemek; değişim tasarım gereği anlıktır.
