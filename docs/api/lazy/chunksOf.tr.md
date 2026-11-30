`chunksOf(key)`, "bu dinamik içe aktarma hangi dosyalara ihtiyaç duyar?" sorusunu, `march build`'in `index.html`'e yazdığı
manifestoyla yanıtlar. Manifesto, her `import()`'un kaynak dosyasını (anahtar, örneğin `src/pages/users.tsx`) o içe
aktarmanın çektiği derlenmiş parçalara eşler: kendi JavaScript'i, bağlı olduğu ortak parçalar ve CSS'i. March bu yanıtla
hepsini tek seferde indirir; içe aktarmaları tek tek keşfetmek ("şelale") gerekmez. Yönlendirici ve `lazy()` için bir yapı
taşıdır; uygulama kodunda nadiren doğrudan gerekir.

## Ne zaman kullanılır

- Bir rotanın ya da tembel parçanın neleri indireceğine bakmak (hata ayıklama, derleme raporu, özel önyükleyici):
  **chunksOf**.
- Bu dosyaları gerçekten önceden yüklemek: **preloadChunks** (anahtarla) ya da **preloadFiles** (listeyle).

## Parametreler

- `key` — manifesto anahtarı: dinamik içe aktarmanın kaynak yolu. Derleyici bunu `() => import("./pages/users.tsx")`
  biçimindeki yükleyicilere ekler; `loaderKey(fn)` geri okur.

## Dönüş değeri

Dosya yollarından oluşan salt okunur bir dizi (uygulama köküne göre, örneğin `"assets/chunks/users-H.js"`) ya da manifesto
yoksa (geliştirme, `#march-manifest` bloğu yok) veya anahtar içinde değilse `null`. Manifesto ilk kullanımda bir kez,
`<script type="application/json" id="march-manifest">` içinden okunur; değiştirmek için `setPreloadManifest` kullan.

## Örnek

```ts
import { chunksOf, loaderKey } from "march/lazy";

const loadUsers = () => import("./pages/users.tsx");

// in a production build this prints e.g. ["assets/chunks/users-H.js", "assets/chunks/table-H.css"]
console.log(chunksOf(loaderKey(loadUsers) ?? "src/pages/users.tsx"));
```

## Sık yapılan hatalar

- `null`'ı hata saymak: yalnızca "bilinmiyor" demektir, geliştirmede normaldir.
- Anahtar olarak derlenmiş dosya adını kullanmak: anahtar **kaynak** yoludur.
