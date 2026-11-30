`setPreloadManifest(manifest, base)`, March'ın parçaları önceden yüklemek için kullandığı derleme manifestosunu değiştirir.
Normalde March, `march build`'in `index.html`'e koyduğu `<script type="application/json" id="march-manifest">` bloğunu
bir kez okur. Böyle bir blok yoksa bu fonksiyonu kullan: testlerde, manifestoyu başka yerden sunan özel bir sunucuda ya
da başka bir uygulamanın parçalarını yüklemek isteyen bir kabukta.

## Ne zaman kullanılır

- Elle yazılmış manifestoyla önceden yükleme ya da rota birim testleri: **setPreloadManifest**.
- Manifestoyu gömmek yerine JSON olarak sunan sunucu: ayrıştırılmış nesneyle **setPreloadManifest**.
- Normal bir `march build` uygulaması: asla; gömülü blok otomatik okunur.

## Parametreler

- `m` — `{ "<kaynak anahtarı>": ["<derlenmiş dosya>", …] }` biçiminde manifesto ya da "manifesto yok" için `null` (hiçbir
  şey önceden yüklenmez). Anahtarlar dinamik içe aktarmaların kaynak yollarıdır, değerler her birinin ihtiyaç duyduğu
  dosyalardır (önce JS, sonra ortak parçalar ve CSS).
- `base` — dosya yollarının çözüleceği isteğe bağlı mutlak URL. Verilmezse yollar uygulamanın tabanına (`appBaseUrl()`)
  göredir.

## Dönüş değeri

Yok. Ayrıca daha önce istenmiş ya da prefetch edilmiş dosyaları unutur; sonraki önceden yükleme temiz başlar (testler
arasında çağırmak güvenlidir).

## Örnek

```ts
import { setPreloadManifest, preloadChunks } from "march/lazy";

// in a test: pretend the build produced this manifest
setPreloadManifest({
  "src/pages/users.tsx": ["assets/chunks/users-H.js", "assets/chunks/table-H.css"],
}, "https://app.example.com/");

preloadChunks("src/pages/users.tsx"); // adds a modulepreload and a style preload link
```

## Sık yapılan hatalar

- Anahtarları derlenmiş adlarla vermek: anahtarlar kaynak yollarıdır, değerler derlenmiş dosyalardır.
- İlk önceden yüklemeden sonra çağırıp eski bağlantıların kaybolmasını beklemek: `<head>`'deki bağlantılar kalır.
