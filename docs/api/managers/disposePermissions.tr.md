`disposePermissions()` izin yöneticisini kapatır. Yönetici her tarayıcı iznini (konum, bildirim, kamera, mikrofon…) sinyal
olarak sunar ve hepsi için tek bir istek akışı işletir. `disposePermissions()` tarayıcının izin değişikliklerini izlemeyi
bırakır ve okuduğu durumları unutur. Bir şey döndürmez.

## Ne zaman kullanılır

- Taklit edilmiş `navigator.permissions` ile test temizliği.
- Kullanıcı site ayarlarını değiştirdikten sonra tüm izinleri yeniden okumak: tek bir izin için bir şeyi atmayan
  `permissions().refresh(name)` da çağırabilirsin.
- `consent` ya da `requesters` değiştirmek: **configurePermissions** senin yerine dispose eder.

## Nasıl çalışır

Örneği durmuş olarak işaretler ve `PermissionStatus` nesnelerine eklenen `change` dinleyicilerini kaldırır. Sonrasında süren
sorgular biter ama sonuçları yok sayılır. Önbellekteki durumlar ve bekleme bayrakları örneğin içindedir, kaybolur. Tarayıcının
gerçek izinlerine dokunulmaz: hiçbir şey geri alınmaz. Sonraki `permissions()` çağrısı yeni yönetici kurar; her `state(name)`
`"prompt"` (ya da `"unsupported"`) ile başlar ve tarayıcı cevap verince güncellenir. `location` ve `notifications` bu yöneticiyi
erişici üzerinden okur, yeniyi izler.

## Örnek

```ts
import { permissions, disposePermissions } from "march/managers";

console.log(permissions().state("camera"));   // "prompt", then updates to what the browser says

disposePermissions();                         // no longer follows changes

// new instance: asks the browser again for each permission that is read
console.log(permissions().state("camera"));
```

## Sık yapılan hatalar

- Bir izni "geri almak" için kullanmak: bunu yalnızca kullanıcı tarayıcıda yapabilir.
- Dispose'tan hemen sonra durumu okuyup güvenmek: sorgu dönene kadar `"prompt"` ile başlar.
