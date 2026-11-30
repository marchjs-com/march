`signedIn()`, March'a bildirildiği kadarıyla bir kullanıcı oturum açmışken `true` döndürür: `setAccess()`'e verdiğin `user`
`null` değildir. Reaktiftir; bu yüzden onu okuyan bir menü ya da düğme, `setAccess()` yeniden çağrıldığı anda "Giriş yap"
ile "Çıkış yap" arasında geçiş yapar.

## Ne zaman kullanılır

- Arayüzü oturum açık ve kapalı durumlar arasında değiştirmek: üst çubuk düğmeleri, karşılama mesajı, "sepetin" bağlantısı.
- Adı verilmiş bir izin, rol ya da yöntem gereksinimi: oturum denetimini içeren `<Can>`, `<Gate>` ya da `denied()`.
- Gerçek kimlik doğrulama: bu sunucunun işidir. March yalnızca ona verdiğin yanıtı tutar.

## Nasıl çalışır

`signedIn()`, `!!access().user` demektir: doğru değerli bir `user` nesnesi oturum açık anlamına gelir. `setAccess({ user: { … } })`
uygulamayı oturum açmış yapar; `setAccess(null)` ya da `setAccess({ user: null })` kapatır. Roller, izinler ve yöntemler ayrı
listelerdir: kişi hiç rolü olmadan da oturum açmış olabilir, `roles` olup `user` olmayan durum oturumsuz sayılır.

## Dönüş değeri

`boolean`.

## Örnek

```tsx
import { setAccess, signedIn, access } from "march/data";

async function signIn() {
  const res = await fetch("/api/session", { method: "POST" });
  const { user, roles, perms } = await res.json();
  setAccess({ user, roles, perms, methods: ["password"] });
}
function signOut() { setAccess(null); }

export function Header() {
  return (
    <header>
      {() => (signedIn()
        ? <button on:click={signOut}>Sign out {String(access().user?.name)}</button>
        : <button on:click={signIn}>Sign in</button>)}
    </header>
  );
}
```

## Sık yapılan hatalar

- JSX dışında bir kez okumak: değer o anki görüntüdür; izlenen yerde oku.
- `user` olmadan `roles` verip `signedIn()` değerinin true olmasını beklemek.
- Açılışta durumu geri yüklemeyi unutmak (sayfa yenileme): oturum denetimi bitince `setAccess`'i yeniden çağır.
