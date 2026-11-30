`disposeHotkeys()` kısayol yöneticisini kapatır. Yönetici bütün sayfa için klavyeyi bir kez dinler ve `hotkeys.bind(...)`
ile kaydettiğin kısayolları çalıştırır. `disposeHotkeys()` dinlemeyi bırakır ve **her bağlamayı ve kapsamı kaldırır**. Bir şey
döndürmez.

## Ne zaman kullanılır

- Test temizliği: bir testin kısayolları sonraki testte tetiklenmesin.
- Tüm kısayol kümesini değiştirmek (girişten sonra farklı bir tuş haritası, mod değişimi) ve yenilerini bağlamak.
- `sequenceTimeout`'u değiştirmek: **configureHotkeys** dispose eder, bu yüzden bağlamadan önce çağır.

## Nasıl çalışır

Belgeden `keydown` dinleyicisini kaldırır, yarım yazılmış diziyi ("g h"nin ilk "g"si gibi) iptal eder ve bağlama ile girilmiş
kapsam listelerini boşaltır. Bağlamalar örneğin içinde saklandığı için dispose sonrası, yeni örnekte yeniden
`hotkeys.bind(...)` çağırana kadar hiçbir şey eşleşmez. Daha önce dönen `off` fonksiyonları zararsız kalıntılardır. Bileşende
`bind` ile yapılan bağlamalar zaten bileşenle birlikte kalkar.

## Örnek

```ts
import { hotkeys, disposeHotkeys } from "march/managers";

hotkeys.bind("mod+k", openSearch, { description: "Search" });
console.log(hotkeys.list().length);   // 1

disposeHotkeys();                     // Ctrl/Cmd+K does nothing now
console.log(hotkeys.list().length);   // 0

function installKeymap() {            // call after sign-in
  hotkeys.bind("mod+k", openSearch, { description: "Search" });
}
```

## Sık yapılan hatalar

- Bağlamadan sonra `configureHotkeys` çağırmak: bağlamaları sessizce siler.
- Bağlı kısayolların dispose sonrası geri geleceğini sanmak: gelmez; yeniden kaydet.
