`throttleBypass(fn)`, `fn`'i o çağrı için sınırlayıcı kapalıymış gibi çalıştırır. `fn`'in başlattığı istekler tam hızda
gider, `throttleRequests()` içine kaydedilmez ve profil çevrimdışı diye başarısız olmaz. Yavaşlatılmaması gereken bir
aracın kendi trafiği için kullan: kendi verisini yükleyen bir geliştirici aracı, kaydeden bir düzenleyici, kullanıcıya
ağın "çevrimdışı" olduğunu söyleyen bir sağlık denetimi.

## Parametreler

- `fn` — `() => T`. Hemen çağrılır.

## Dönüş değeri

`fn`'in döndürdüğü şey (`T`).

## Nasıl çalışır

Bir sayacı artırır, `fn`'i çağırır ve `finally` içinde sayacı azaltır; yani bir hata fırlasa da sınırlayıcı yeniden
açılır. Yalnızca `fn`'in **eşzamanlı** kısmı kapsanır. Denetim bir istek başlarken yapılır: doğrudan `fn` içindeki
`fetch(...)` atlanır, ama `fn`'in daha sonra (bir `await`'ten sonra, bir zamanlayıcıda ya da olay işleyicisinde)
başlattığı istek normal şekilde yavaşlatılır. Birkaç istek için sınırsızlık gerekiyorsa hepsini `fn` içinde eşzamanlı
başlat (söz'leri topla) ya da sayfanın gerçek `fetch`'ini kullan.

## Örnek

```ts
import { throttleBypass } from "march/ui";

// The tool's own manifest must load instantly even on "Slow 3G"
const manifestPromise = throttleBypass(() => fetch("/tool/manifest.json").then((r) => r.json()));

// Start two requests at once; both skip the throttle
const [a, b] = throttleBypass(() => [fetch("/tool/a.json"), fetch("/tool/b.json")]);
```

## Sık yapılan hatalar

- Bir async işlevi sarıp ilk `await`'ten sonraki işin sınırsız olmasını beklemek: olmaz. Yalnızca `fn` eşzamanlı
  çalışırken yapılan çağrılar atlanır.
- Uygulama için "sınırlayıcıyı kapatmak" amacıyla kullanmak: onun için `setThrottle(null)` kullan.
