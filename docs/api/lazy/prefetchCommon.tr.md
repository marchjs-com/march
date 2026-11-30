`prefetchCommon()`, uygulamanın paylaşılan "ortak" parçasını sessizce indirir. `march build` uygulamayı parçalara
böldüğünde, birçok sayfanın kullandığı küçük kod parçaları tek bir ortak parçada toplanır (manifesto anahtarı
`march:common`). Bunu tarayıcı boştayken en düşük öncelikle getirmek, kullanıcının açacağı sonraki sayfanın onu zaten
önbellekte bulmasını sağlar. Yönlendirici bunu ilk sayfa göründükten sonra çağırır; sen normalde çağırmazsın.

## Ne zaman kullanılır

- Özel bir yönlendirici ya da kabuk yazıyorsun ve "boştayken paylaşılan kodu ısıt" davranışını istiyorsun:
  **prefetchCommon** (bir `whenIdle` geri çağrısı içinde).
- Belirli tek bir sayfayı önceden getirmek: `low = true` ile **preloadChunks**.

## Nasıl çalışır

Önce `saveData()`'ya bakar: ziyaretçi veri tasarrufu istemişse ya da 2G sınıfı bağlantıdaysa hiçbir şey indirilmez. Aksi
halde `preloadChunks("march:common", true)` çağrılır; her dosya için bir `<link rel="prefetch">` ekler. Derleme
manifestosu yoksa (geliştirme) getirilecek bir şey yoktur.

## Dönüş değeri

Ortak parçanın dosyaları kuyruğa alındıysa `true`; veri tasarrufu açıksa ya da manifestoda ortak parça yoksa `false`.

## Örnek

```ts
import { prefetchCommon, whenIdle } from "march/lazy";

// in a custom shell: after the first page is on screen, quietly fetch the shared code
whenIdle(() => { prefetchCommon(); });
```

## Sık yapılan hatalar

- İlk sayfa hazır olmadan çağırmak: tahmine dayalıdır ve sayfanın şimdi ihtiyaç duyduğu şeylerden sonra gelmelidir.
- `false`'u hata saymak: yavaş ya da veri tasarruflu bağlantılarda ve geliştirmede normal yanıttır.
