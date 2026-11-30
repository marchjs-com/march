`stack`, yeni sayfanın eskisinin üstüne yığına bırakılan bir kart gibi kaydığı, eski sayfanın ise biraz küçülüp
kararırken geri battığı bir sayfa geçişidir. Geri giderken tersine döner: üstteki sayfa kayıp gider, alttaki yeniden
yükselir. Uygulamada derine inip geri çıkma hissi verir; ayrıntıya inen akışlara (listeden ayrıntıya, ayarlardan alt
sayfaya) uygundur.

## Ne zaman kullanılır

- Yeni ekranın öncekinin "üstünde" olduğu hiyerarşik gezinme: **stack**.
- Sıradan içerik değişimi: `pageTransitions()`'ın yerleşik `fade`, `slide` ya da `scale` türleri.
- Diğer varyantlar: `circle`, `wipe`, `cube`, `flipPage`, `zoomThrough`, `curtain`, `blinds`, `pixelDissolve`,
  `morphPage` (hepsi `march/motion`'dan).

## Nasıl çalışır

`stack` bir `PageVariant`'tır: `{ name: "stack", frames }`. Kaydedene kadar hiçbir şey yapmaz ve sayfa geçişlerinin açık
olması gerekir:

1. Yönlendiriciyi oluşturduktan sonra bir kez `pageTransitions()` çağırın.
2. `usePageTransitions(stack)` çağırın (yalnızca kullandığınız varyantları kaydedin; gerisi pakete girmez).
3. Bir rotada adını verin: `meta: { transition: "stack" }`; ya da uygulama varsayılanı olarak
   `pageTransitions({ type: "stack" })`.

İleri: yeni sayfa, eskinin üstüne satır sonu yönünden (LTR'de sağdan, RTL'de soldan) girer; eskisi %92'ye küçülür ve
%72 parlaklığa kararır. Geri: terk edilen sayfa, alttaki sayfanın üstünde satır sonu yönüne doğru kayıp çıkar; alttaki
normal boyut ve parlaklığa döner. Karar veren rota, ileri giderken gösterilen, geri giderken terk edilendir
(`resolveTransition`'a bakın). Her kare bir motor animasyonudur; genel hız, duraklatma ve azaltılmış hareket geçerlidir
(azaltılmış harekette değişim anlıktır).

## Örnek

```ts
import { createRouter } from "march/router";
import { pageTransitions, usePageTransitions, stack } from "march/motion";

createRouter({
  routes: [
    { path: "/", component: Home },
    // the detail page lies on top of the list
    { path: "/projects/:id", component: Project, meta: { transition: "stack" } },
  ],
});

pageTransitions({ type: "fade" });
usePageTransitions(stack);
```

## Sık yapılan hatalar

- `usePageTransitions(stack)`'i unutmak: bilinmeyen tür adı sessizce uygulama varsayılanına düşer.
- Kardeş sayfalar (sekmeler) arasında kullanmak: hiyerarşi ima eder; `fade` ya da `slide` kullanın.
- Eski sayfanın hareket etmesini beklemek: yalnızca küçülür ve kararır; yolculuğu yeni sayfa yapar.
