`disposeSession()` oturum yöneticisinin bu sekmedeki işleyişini durdurur: saniyelik zamanlayıcıyı, sekmeleri eşgüdümlü
tutan `storage` dinleyicisini ve kullanıcı etkinliğine yapılan aboneliği. Kimseyi oturumdan çıkarmaz.

## Ne zaman kullanılır

- Testlerde, vakalar arasında zamanlayıcıyı ve dinleyicileri sıfırlamak için.
- Oturumu yürüten uygulama parçası kaldırılırken (sıcak yeniden yükleme, widget'ınızı sayfadan söken bir ev sahibi sayfa).
- Kullanıcıyı çıkış yaptırmak için değil: bunun için `session().end()` kullanın; bitiş zamanını bu sekmede ve diğer
  sekmelerde temizler. Süreyi değiştirmek için de değil: `configureSession({ duration })` sizin için kapatıp yeniden kurar.

## Nasıl çalışır

Oturum yöneticisi tembel oluşturulan tek bir örnektir (`defineManager`). Kapatmak örneğin temizliğini çalıştırır
(interval'i temizler, `storage` dinleyicisini kaldırır, idle yöneticisinin etkinlik aboneliğinden çıkar), örneği unutur
ve `managers` kanalında `session:dispose` olayını yayımlar. `session()` üzerinden okuyan bağlamalar yeni örneği izler.

Bitiş zamanı silinmez. Varsayılan olarak `localStorage`'da (`m.session` anahtarı) durur; sonraki `session()` çağrısı onu
geri okur: kayıtlı bitiş zamanı hâlâ gelecekteyse yeni örnek aynı oturumu doğru bir `remaining()` ile sürdürür. Kapatmak
hiçbir şey yazmadığı ve `end` yayımlamadığı için diğer sekmeler bir değişiklik görmez.

Yönetici kapalıyken zamanlayıcı yoktur; `session:warn` ve `session:expire` tetiklenmez, `onExpire` çağrılmaz. Yönetici
yeniden kullanıldığında kayıtlı bitiş zamanı geçmişse yeni örnek onu sürdürmez: `active()` `false` olur ve o eski oturum
için `onExpire` çalışmaz.

## Dönüş değeri

`void`.

## Örnek

```ts
import { session, configureSession, disposeSession } from "march/managers";

configureSession({ duration: 15 * 60_000, onExpire: () => location.assign("/login") });
session().start();

// leaving the authenticated area of the app: stop ticking, keep the stored deadline
export function leaveApp(): void {
  disposeSession();
}
```

## Sık yapılan hatalar

- Çıkış yaparken `disposeSession()` çağırmak. Oturum sayfa yenilenince hâlâ geçerli olur; onun yerine `session().end()`
  çağırın.
- Yönetici kapalıyken uyarı ya da süre dolumunun yine de gerçekleşeceğini sanmak. Yeniden kullanılana kadar hiçbir şey
  çalışmaz.
