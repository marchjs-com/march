`disposeCache()` uygulama önbelleğini kapatır. Önbellek, hesaplanmış ya da getirilmiş değerleri yaşam süresi, etiketler ve
stale-while-revalidate ile bellekte tutar. `disposeCache()` onu boşaltır, diğer katmanları izlemesini durdurur ve örneği
unutur. Bir şey döndürmez.

## Ne zaman kullanılır

- Çıkış yaparken: önceki kullanıcının önbelleğe alınmış verisi sonrakine gösterilmemeli.
- Test temizliği.
- Şema değişikliğinden sonra her şeyi atmak: örneği ve isabet/ıskalama sayaçlarını koruyan `appCache().clear()` de olur.
- `maxEntries`, `ttl` ya da `staleFor` değerlerini değiştirmek: **configureCache** senin yerine dispose eder.

## Nasıl çalışır

Canlı örnek varsa `follow(...)` ile eklenen her bağlantıyı (örneğin `net`'in `onInvalidate`'ine bağlantıyı) ayırır, sonra
tüm kayıtları ve süren yüklemeler tablosunu temizler. Sayaçlar (`stats()`) sonraki örnekte sıfırdan başlar. Zaten çalışan
bir yükleme yine biter, ama sonucu eski örneğe gider ve yeni örnekten görünmez. Sonraki `appCache()` çağrısından sonra
`net.invalidate(...)` bu önbelleği temizlesin istiyorsan `follow(onInvalidate)`'i yeniden çağırmalısın.

## Örnek

```ts
import { appCache, disposeCache } from "march/managers";
import { onInvalidate } from "march/net";

appCache().follow(onInvalidate);
appCache().set("user:42", { name: "Ada" }, { ttl: "5m", tags: ["users"] });

async function logout() {
  await api.post("/logout");
  disposeCache();                       // nothing of this user stays in memory
  appCache().follow(onInvalidate);      // the new instance has to follow net again
}
```

## Sık yapılan hatalar

- `follow(...)`'u yeniden çağırmayı unutmak: `net.invalidate()` artık önbelleğe ulaşmaz.
- "Yenile" yerine kullanmak: değerleri atar, yeniden yüklemez. Tekrar getirmek için `wrap(key, load)` kullan.
