`HYDRATING_ATTR`, `hydrate()` uygulamayı ekran dışında kurarken `<html>` üzerine koyduğu `"data-m-hydrating"` niteliğinin
adıdır. Sayfanın geri kalanına şunu söyler: "çizilmekte olan şey zaten önceden üretilmiş HTML olarak ekranda".

## Ne zaman kullanılır

- Önceden üretilmiş bir sayfanın ilk boyanışında oynamaması gereken bir giriş animasyonu, açılış efekti ya da sayaç
  yazıyorsan: `document.documentElement.hasAttribute("data-m-hydrating")` iken atla. March'ın kendi hareket
  (reveal) kodu bunu yapar.
- Stil dosyasında: `html[data-m-hydrating] .fade-in { animation: none }`.
- Kendin koymazsın; `hydrate()` koyar.

## Nasıl çalışır

`hydrate()` niteliği uygulamayı ekran dışı kutuya çizmeden hemen önce koyar ve canlı düğümler önceden üretilmiş olanların
yerine geçtiğinde, değiştirme anında kaldırır. Eski HTML baştan beri görünür olduğundan, yeni düğümlerde "gizliden"
başlayan bir animasyon kişinin zaten gördüğü içerikte oynardı; atlamak değiştirmeyi görünmez yapar.

Bilerek bir işlev ya da sinyal değil, düz bir DOM niteliğidir: hareket kodu `march/seo/hydrate` parçasını içe aktarmadan
okuyabilir, böylece önceden üretim yapmayan uygulamalar bunun bedelini ödemez. Sabit, bu modülü zaten içe aktaran kodun
metni tekrar yazmaması için vardır.

## Örnek

```ts
import { HYDRATING_ATTR } from "march/seo/hydrate";

// Run an entrance effect only when the content is not already on screen
function reveal(el: HTMLElement) {
  if (document.documentElement.hasAttribute(HYDRATING_ATTR)) return;
  el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
}
```

## Sık yapılan hatalar

- Her sayfada yüklenen koda yalnızca metin için `HYDRATING_ATTR` içe aktarmak: orada `"data-m-hydrating"` yazısını
  kullan, hydrate parçası yüklenmesin.
- Niteliği elle koymak ya da kaldırmak: sahibi `hydrate()`'tir ve değiştirmede kaldırır.
