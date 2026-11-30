`loaderKey(fn)`, March derleyicisinin bir yükleyici fonksiyona iliştirdiği manifesto anahtarını okur.
`() => import("./pages/users.tsx")` yazdığında derleyici bu ok fonksiyonuna içe aktarmanın kaynak yolunu etiket olarak
ekler; `loaderKey` bu etiketi döndürür, böylece yönlendirici ve `lazy()` içe aktarmayı derleme manifestosunda bulup
bütün parçalarını önceden yükleyebilir.

## Ne zaman kullanılır

- Yükleyiciyi tanıyan kendi kodunu yazıyorsun (özel yönlendirici, önyükleyici) ve bir yükleyicinin anahtarı lazım:
  **loaderKey**.
- Sıradan uygulama kodunda: hiç. Yükleyiciyi `lazy()`'ye ya da bir rotaya ver, March gerisini yapar.

## Parametreler

- `fn` — bir yükleyici fonksiyon ya da herhangi bir değer. Fonksiyon olmayanlar, `null` ve `undefined` tolere edilir.

## Dönüş değeri

Anahtar dizgesi (örneğin `"src/pages/users.tsx"`) ya da fonksiyon etiketlenmemişse `undefined`. Fonksiyon düz bir
`() => import("./x")` oku değilse (örneğin önce bir yardımcı çağırıyorsa) ya da kod March derleyicisinden geçmediyse
(fonksiyonları elle kuran testlerde olduğu gibi) etiketsizdir.

## Örnek

```ts
import { loaderKey, preloadChunks } from "march/lazy";

const loadUsers = () => import("./pages/users.tsx");

// warm up a page before the user clicks the link; does nothing when the key is unknown
function warm(loader: () => Promise<unknown>) {
  preloadChunks(loaderKey(loader), true); // true = lowest priority (prefetch)
}
warm(loadUsers);
```

## Sık yapılan hatalar

- İçe aktarmayı başka bir fonksiyonla sarıp anahtar beklemek: yalnızca derleyicinin etiketlediği ok fonksiyonu taşır.
- `undefined`'ı başarısızlık saymak: yükleyici yine çalışır, yalnızca anahtarla önceden yüklenemez.
