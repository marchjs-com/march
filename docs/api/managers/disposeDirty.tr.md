`disposeDirty()` kaydedilmemiş değişiklik yöneticisini kapatır. Bu yönetici uygulamanın hangi parçalarında kaydedilmemiş
düzenleme olduğunu izler ve sekme kapanmadan ya da route değişmeden önce kullanıcıyı uyarır. `disposeDirty()` bu uyarıları
kapatır, her kaydı unutur ve bir şey döndürmez.

## Ne zaman kullanılır

- Test temizliği: bir taslağı kirli işaretleyen test, sonraki geçişte "Kaydetmeden çıkılsın mı?" sorusuna yol açmasın.
- Başarılı bir "kaydet ve ayrıl" akışından sonra kesin temiz bir başlangıç istediğinde.
- `warnOnUnload`, `guardRoutes` ya da `confirm` değerlerini değiştirmek: **configureDirty** senin yerine dispose eder.

## Nasıl çalışır

Tarayıcının `beforeunload` dinleyicisini, router'ın `beforeLeave` korumasını ve `dirty:change` bildiren reaktif etkiyi
kaldırır. İzlenen ve işaretlenen kayıtlar örneğin içinde yaşadığı için onunla birlikte atılır; hâlâ ekranda olan formlar,
yeni örnekte yeniden `dirtyState().track(...)` çağırana kadar **artık korunmaz**. Sonraki `dirtyState()` çağrısı güncel
yapılandırmayla ve kayıtsız yeni bir yönetici kurar.

## Örnek

```ts
import { dirtyState, disposeDirty } from "march/managers";

dirtyState().mark("draft", "Draft note");
console.log(dirtyState().any());   // true: closing the tab would warn

disposeDirty();                    // no more tab warning, no router question

console.log(dirtyState().any());   // false: a new, empty instance
```

## Sık yapılan hatalar

- Açık bir form olan ekranda çağırmak: form sessizce korumasını kaybeder.
- `dirtyState().clean(id)` ya da veriyi kaydetmek yerine kullanmak: dispose tüm servis içindir.
