`setHeadHandler(fn)`, yönlendiricinin her gezinmede yeni rotanın baş (head) bilgisiyle çağıracağı tek bir fonksiyonu
kaydeder: rota, rotanın `head` tanımı ve başlığı. Başka bir modülün (pratikte `march/seo`), yönlendirici SEO'dan
habersizken, rotanın head tarifini gerçek `<title>`, `<meta>` ve `<link>` etiketlerine çevirmesini sağlayan kancadır.
`null` vermek işleyiciyi kaldırır.

## Ne zaman kullanılır

- **Uygulama kodunda: neredeyse hiç.** `march/seo`'dan `installSeo()` çağır ve rotalara `head` ver; bu işleyiciyi senin
  yerine kurar.
- Yalnızca kendi head yönetimini yazıyorsan (başka bir etiket kütüphanesi, sunucu tarafı toplayıcı) ve her gezinmeden
  sonra eşleşen rotanın head'e ne istediğini bilmen gerekiyorsa.

## Nasıl çalışır

Yalnızca tek işleyiciye yer vardır: yenisini kaydetmek eskisini değiştirir. Bir gezinme rotayı eşleştirip koruyucular
geçtikten sonra yönlendirici önce `setMeta` uygular (rotanın başlığı ve `description` değeri), sonra `fn(to, head, title)`
çağırır:

- `to` — `RouteTarget` (`path`, `params`, `query`, `meta`, `route`); hiçbir rota eşleşmediyse ("bulunamadı") `null`.
- `head` — sayfa modülünün `head` dışa aktarımı, yoksa rotanın `head` seçeneği, yoksa `undefined`. Nesne ya da `to`
  alan bir fonksiyon olabilir; nasıl okunacağına işleyici karar verir.
- `title` — çözülmüş başlık (yönlendiricinin `title` seçeneği, sayfanın `title` değeri ya da rotanın `title` değeri),
  yoksa `undefined`.

"Bulunamadı" durumunda `fn(null, null, undefined)` çağrılır. Kendi adresi olan yönlendiriciler için
(`memoryHistory`) çağrılmaz; çünkü onların head'i sayfanın head'i değildir.

## Parametreler

- `fn` — `(to, head, title) => void`; işleyiciyi kaldırmak için `null`.

## Örnek

```ts
import { setHeadHandler } from "march/router";

// log what every route asks for; real apps use installSeo() from "march/seo" instead
setHeadHandler((to, head, title) => {
  if (!to) { document.title = "Not found"; return; }
  console.log("route", to.path, "head", head, "title", title);
});

// later: stop listening
setHeadHandler(null);
```

## Sık yapılan hatalar

- `installSeo()` ile birlikte kullanmak: sonraki çağrı kazanır, diğeri çalışmaz olur.
- `head` değerinin nesne olduğunu varsaymak: fonksiyon olabilir ya da hiç olmayabilir.
- İşleyicide yavaş iş yapmak: gezinmenin ortasında çalışır.
