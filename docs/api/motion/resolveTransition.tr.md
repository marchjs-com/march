`resolveTransition`, tek bir gezinme için hangi sayfa geçişinin oynayacağına karar verir: hangi tür (`fade`, `slide`,
`scale`, `none` ya da `circle` gibi bir varyant), ne kadar sürede, hangi yavaşlama eğrisiyle ve ne kadar mesafeyle.
Üç kaynağı sabit bir sırayla birleştirir: rotanın kendi `meta.transition`'ı, `pageTransitions()`'a verdiğiniz uygulama
geneli varsayılanlar ve March'ın yerleşik varsayılanları. Yönlendirici entegrasyonu her sayfa değişiminde bunu çağırır;
doğrudan yalnızca sayfa geçişleri etrafında araç ya da test yazarken karşılaşırsınız. Uygulamada geçişi
`pageTransitions()` ve `meta.transition` ile ayarlayın.

## Ne zaman kullanılır

- Bir rota çiftinin hangi geçişi alacağını önizlemek ya da test etmek için: **resolveTransition**.
- Uygulamada geçiş ayarlıyorsanız: bir kez `pageTransitions({ type: "slide" })`, rotalarda
  `meta: { transition: "scale" }`; gerisini bu fonksiyon yapar.
- Yalnızca bir türün keyframe'leri gerekiyorsa: `transitionFrames`.

## Nasıl çalışır

`dir`, `"forward"` ya da `"back"`'tir. İleri giderken gösterilen rota (`to`) karar verir; geri giderken terk edilen
rota (`from`) karar verir; böylece geri tuşu önceki sayfanın kendi geçişini değil, aynı geçişin tersini oynatır.
Rotanın `meta.transition` değeri şunlardan biri olabilir:

- bir dize: `fade`, `slide`, `scale`, `none` ya da `definePageTransition` / `usePageTransitions` ile eklenen bir ad
  (bilinmeyen adlar yok sayılır);
- `false`: geçiş yok (`none`);
- `{ type, duration, easing, distance }` nesnesi;
- rota parametrelerinin bir fonksiyonu; yukarıdakilerden birini döndürür, böylece bir rota `:id`'ye göre değişebilir.

Her alan sonra ayrı ayrı geri düşer: rota, sonra `base`, sonra varsayılan: tür `"fade"`, süre motorun varsayılan
zamanlamasından, yavaşlama `"out"`, mesafe `32` px.

## Parametreler

- `base` — uygulama geneli `PageTransitionSpec` (`pageTransitions()`'a verilen).
- `to`, `from` — her biri `{ meta?, params? }` tarafı ya da `null` / `undefined`.
- `dir` — `"forward"` ya da `"back"`.

## Dönüş değeri

Bir `ResolvedTransition`: `{ type, duration, easing, distance }`, tüm alanlar dolu.

## Örnek

```ts
import { resolveTransition } from "march/motion";

const base = { type: "slide", duration: 320 };
const photo = { meta: { transition: "scale" }, params: { id: "7" } };
const list = { meta: {}, params: {} };

// forward to the photo: the photo route decides
resolveTransition(base, photo, list, "forward"); // { type: "scale", duration: 320, easing: "out", distance: 32 }
// back to the list: the route left (the photo) decides again, so back plays scale reversed
resolveTransition(base, list, photo, "back");    // type "scale"
// the list route has no meta: the app default applies
resolveTransition(base, list, null, "forward");  // type "slide"
```

## Sık yapılan hatalar

- Geri giderken varış rotasının karar vereceğini beklemek: karar veren, terk ettiğiniz rotadır.
- Kimsenin kaydetmediği bir tür adı vermek: sessizce yok sayılır, `base` ya da `fade` kullanılır.
- Geçişi başlatmak için uygulama kodunda çağırmak: yalnızca seçimi hesaplar; geçişi yönlendirici oynatır.
