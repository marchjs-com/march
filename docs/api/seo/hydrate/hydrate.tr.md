`hydrate()`, `march build`'in zaten önceden ürettiği bir sayfada uygulamanı boş bir yanıp sönme olmadan başlatır.
Sunucu (ya da derleme) gerçek HTML gönderdi; kişi içeriği hemen görür ve arama motorları da ona sahiptir. `hydrate`,
canlı uygulama hazır olduğunda bu HTML'i tek adımda canlı uygulamayla değiştirir. Giriş dosyasında `render()` yerine
kullanılır.

## Ne zaman kullanılır

- Uygulama `seo: { prerender }` ile derlendi ve HTML dosyaları çizilmiş rotaları zaten içeriyor: **`hydrate`**.
- Önceden üretim yok ya da düz bir tek sayfalı uygulama: `render()` kullan; `hydrate` zaten ona düşer.

## Nasıl çalışır

March DOM'u mevcut işaretlemeyi yamamak yerine ince taneli bağlamalarla kurar; bu yüzden buradaki "hydration" bir
bağlama değil, bir **değiştirmedir**:

1. `el`'de `data-m-prerender` niteliği yoksa tam olarak `render(fn, el)`'dir.
2. Varsa `prerenderedFor(el)`, adresin önceden üretilen rotayı gösterip göstermediğine bakar. Başka bir rotayı
   gösteriyorsa (SPA yedeği, hash rota, 404 yedeği) eski içerik hemen kaldırılır ve uygulama normal çizilir; yanlış
   hiçbir şey yanıp sönmez.
3. Eşleşiyorsa uygulama ekran dışı bir `<div>`'e çizilir, önceden üretilmiş sayfa görünür kalır: bağlantılar çalışır, metin
   seçilebilir. O sürede `<html>` üzerinde `data-m-hydrating` bulunur; giriş animasyonları atlanır (içerik zaten
   ekranda).
4. Uygulama hazır olunca düğümleri eskilerin yerine tek adımda geçer ve nitelik kaldırılır. "Hazır": yönlendiricinin ilk
   görünümü var, bekleyen iş yok ve içeride `aria-busy="true"` öğe yok. Bir zamanlayıcı `timeout` sonra değiştirmeyi
   zorlar.

Eski DOM'un durumu (içindeki kaydırma, yazılmış metin) taşınmaz; değiştirme, insanlar sayfaya dokunmadan önce olur.

## Parametreler

- `fn` — kök işlev, örn. `() => <Router />`.
- `el` — önceden üretilmiş HTML'i tutan öğe (`document.getElementById("app")`).
- `opts` — `HydrateOptions`: `ready` (`() => boolean`, ne zaman değiştirileceği; varsayılan yukarıda) ve `timeout`
  (zorla değiştirmeden önceki ms; varsayılan `4000`).

## Dönüş değeri

Bir dispose işlevi. Çağırmak, olmadıysa değiştirmeyi tamamlar ve uygulamayı söker.

## Örnek

```tsx
import { hydrate } from "march/seo/hydrate";
import { Router } from "march/router";

// Replaces render(...) in main.tsx
const stop = hydrate(() => <Router />, document.getElementById("app")!, { timeout: 3000 });
// stop() unmounts the app (tests, hot reload)
```

## Sık yapılan hatalar

- Önceden üretilmiş sayfada `render()` kullanmak: eski HTML önce kaldırılmaz, içerik iki kez görünür.
- Hiç true olmayan özel bir `ready`: sayfa `timeout`'a kadar statik HTML'de kalır.
