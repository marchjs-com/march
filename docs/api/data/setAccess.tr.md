`setAccess(input)`, March'a **kimin oturum açtığını ve neler yapabileceğini** söyler. Oturum açtıktan, kapattıktan ve jeton
yeniledikten sonra çağırırsın. Erişim yardımcılarının geri kalanı (`can`, `hasRole`, `hasMethod`, `signedIn`, `role`,
`denied`, `<Can>`, `<Gate>`) burada ayarladığını okur ve yeniden çağırdığında kendiliğinden güncellenir.

## Ne zaman kullanılır

- Oturum açma çağrın (ya da açılıştaki oturum denetimi) başarılı olur olmaz: kullanıcıyı ve yetkilerini ver.
- Çıkışta: `setAccess(null)`.
- Uygulama açıkken izinler değiştiğinde (yükseltme, rol değişikliği).
- Kimseyi oturum açtırmaz ve sunucuyla konuşmaz. Kimlik doğrulama ve gerçek izin denetimleri sunucunun işidir.

## Nasıl çalışır

Tüm durumu donmuş bir kopyayla tek seferde değiştirir. Girdi alanları:

- `user` — kişiyi anlatan herhangi bir nesne (`{ id, name, … }`); `null` ya da yoksa oturum kapalı demektir.
- `roles` — rol adları. İlki birincil roldür.
- `perms` — izin adları; `"*"` her izni verir.
- `methods` — nasıl oturum açıldığı (`"password"`, `"otp"`, `"passkey"`, …).
- `meta` — başka her şey (plan, kiracı kimliği).

`roles`, `perms` ve `methods` herhangi bir yinelenebilir olabilir (dizi, Set); dizilere kopyalanır. Eksik alanlar boş olur.
`setAccess(null)` ya da `setAccess(undefined)` boş duruma sıfırlar. Birleştirme yoktur: her çağrı her şeyi değiştirir; bu yüzden
her seferinde tam resmi ver.

Tip denetimli adlar için bir kez bildir:
`declare module "march/data" { interface AccessRegister { perms: "users.edit" | "users.view"; roles: "admin" | "editor" } }`.

## Parametreler

- `v` — `AccessInput | null | undefined`.

## Dönüş değeri

`void`.

## Örnek

```ts
import { setAccess, clearCache } from "march/data";

export async function onSignedIn(session: { user: { id: number; name: string }; roles: string[]; perms: string[] }) {
  setAccess({ ...session, methods: ["passkey"], meta: { plan: "pro" } });
}

export function onSignedOut() {
  setAccess(null); // every Can / Gate / can() updates
  clearCache();    // and forget the previous person's data
}
```

## Sık yapılan hatalar

- Yalnızca değişen alanla çağırmak: her şeyi değiştirir.
- Sayfa yüklenirken çağırmayı unutmak: yenilemeden sonra durum sen geri yükleyene dek boştur.
- İstemci tarafı denetimlerin veriyi koruduğunu sanmak: yalnızca neyin gösterileceğine karar verirler.
