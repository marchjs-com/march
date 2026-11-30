`setThrottleScope(scope)`, sınırlayıcıyı sayfadaki kodun bir kısmıyla sınırlar. Varsayılan olarak sayfanın her `fetch`'i
yavaşlatılır. Bir kapsamla yalnızca kapsamın tanıdığı çağrılar yavaşlar; sayfanın geri kalanı gerçek ağını korur.
MarchIDE, aynı belgeye çizdiği önizlemeyi yavaşlatırken IDE'nin kendisini yavaşlatmamak için bunu kullanır.

## Parametreler

- `scope` — bir `CallScope`, `(stack: string) => boolean`, ya da `null`. İşlev, yapılan isteğin JavaScript çağrı
  yığınını alır; çağrı yavaşlatılacak koda aitse `true` döndürür. `null` kapsamı kaldırır: her çağrı yine yavaşlatılır.

## Nasıl çalışır

Her istekte sınırlayıcı `new Error().stack` üretir ve işlevine verir; böylece çağıranı yığındaki dosyalardan
tanıyabilirsin: `(stack) => /blob:/.test(stack)` "bir `blob:` modülünden yüklenen kod" demektir. Denetim istek
başlarken yapılır; `fetch`, `XMLHttpRequest` ve `throttledImport` için geçerlidir. Kapsam genel durumdur:
`<NetworkThrottle scope={…} />` panel ekrandayken onu ayarlar, kalkınca öncekini geri koyar. `getThrottleScope()` onu
okur.

İşlevi ucuz ve yan etkisiz tut: her istekte çalışır.

## Örnek

```ts
import { installThrottle, setThrottle, setThrottleScope } from "march/ui";

const uninstall = installThrottle();
// Only code that comes from the preview's blob: modules is slowed; the host app keeps full speed
setThrottleScope((stack) => stack.includes("blob:"));
setThrottle({ down: 400, up: 400, latency: 2000 });

// later
setThrottleScope(null);   // everything is slowed again
```

## Sık yapılan hatalar

- Hiçbir şeyle eşleşmeyen bir kapsam (yığın biçimi tarayıcıya göre değişir, küçültülmüş kodda dosya adları farklıdır):
  hiçbir şey yavaşlamaz ve sınırlayıcı çalışmıyor sanılır. Eşleştirmek istediğin kodda `new Error().stack` yazdır.
- Ev sahibinin kuyruğa aldığı bir geri çağrıdan, bir `await`'ten sonra yapılan çağrılar önizlemenin değil ev sahibinin
  yığınını taşıyabilir.
- `installThrottle()`'dan önce ayarlamak sorun değildir; ama `installThrottle()` olmadan hiçbir şey sarılmaz.
