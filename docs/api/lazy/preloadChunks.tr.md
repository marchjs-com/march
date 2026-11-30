`preloadChunks(key, low)`, tarayıcıdan bir dinamik içe aktarmanın ihtiyaç duyduğu bütün dosyaları, içe aktarma çalışmadan
önce indirmeye başlamasını ister. Anahtarı derleme manifestosunda arar (`chunksOf`) ve eşleşen `<link rel="modulepreload">`
/ `preload` / `prefetch` etiketlerini `preloadFiles` ile ekler. Dosyaların hepsi paralel istendiği için sayfa ve ortak
parçaları birbiri ardına değil birlikte gelir.

## Ne zaman kullanılır

- Kullanıcının büyük olasılıkla sonra açacağı sayfayı ya da parçayı ısıtmak (bağlantı üzerine gelince, ilk boyamadan
  sonra): **preloadChunks**.
- Anahtar yerine hazır bir dosya listen var: **preloadFiles**.
- Bileşeni yükleyip çalıştırmak: `lazy(...).preload()` ya da yönlendirici; bunu senin yerine çağırırlar.

## Parametreler

- `key` — manifesto anahtarı (dinamik içe aktarmanın kaynak yolu; bkz. `loaderKey`). `undefined` ve `null` kabul edilir.
- `low` — `false` (varsayılan): yakında gerekecek, `modulepreload` / `preload` (normal öncelik). `true`: tahmine
  dayalı, `prefetch` (en düşük öncelik, sayfanın şimdi ihtiyaç duyduğu şeylerle yarışmaz).

## Dönüş değeri

Anahtar manifestoda varsa ve dosyalar kuyruğa alındıysa `true`; anahtar boş ya da bilinmiyorsa (manifesto yok, geliştirmede
olduğu gibi) `false`. Zaten istenmiş dosyalar iki kez eklenmez.

## Örnek

```tsx
import { loaderKey, preloadChunks } from "march/lazy";

const loadSettings = () => import("./pages/settings.tsx");

function SettingsLink() {
  // on hover the user is likely to click: fetch the page's chunks at normal priority
  return <a href="/settings" on:pointerenter={() => preloadChunks(loaderKey(loadSettings))}>Settings</a>;
}
```

## Sık yapılan hatalar

- Buna güvenirken `false` sonucunu görmezden gelmek: geliştirmede manifesto yoktur ve hiçbir şey önceden yüklenmez.
- Görünen her bağlantı için büyük sayfaları `low = false` ile önceden yüklemek: tahminler için `low = true` kullan.
