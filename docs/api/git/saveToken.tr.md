`saveToken`, bir git sunucusu için oturumu (bir belirteç (token) ve isteğe bağlı kullanıcı adı) kasada saklar. Ardından
`vaultAuth` bunu `clone`, `fetchRemote`, `pull` ve `push`'a kendiliğinden verebilir; kullanıcı sunucu başına bir kez
giriş yapar.

## Ne zaman kullanılır

- Kullanıcı giriş yaptıktan sonra (yapıştırılan kişisel erişim belirteci ya da `githubDeviceFlow`'un döndürdüğü
  belirteç): **saveToken**.
- Kendi arayüzün için geri okumak ("… olarak giriş yapıldı"): `readToken`. Çıkış yapmak: `forgetToken`.
- `vaultAuth(vault, ask)` kullanıyorsan çağırman gerekmez: `ask`'ın döndürdüğünü o kaydeder.

## Nasıl çalışır

`vault`, ada göre `get`, `set` ve `remove` yapabilen herhangi bir şeydir (`TokenStore` biçimi); `march/vault` kasası
uyar. Kayıt `git:<host>` anahtarıyla, verdiğin nesne olarak saklanır; yani kullanıcının parolasıyla şifreli durur ve kasa
kilitliyse çağrı reddedilir. O sunucunun önceki kaydının yerini alır. March belirteci `localStorage`'a, bir URL'ye ya da
log'a asla yazmaz; çağrı bir şey döndürmez, dolayısıyla dönen değerde belirteç yoktur.

## Parametreler

- `vault: TokenStore`: nerede saklanacağı (`march/vault`'tan `createVault()`).
- `host: string`: anahtar; genellikle `hostOf(url)`, örneğin `"github.com"`.
- `t: SavedToken`: `{ token, username?, login? }`. `token` gizli değerdir. `username`, HTTP kullanıcı adı olarak
  gönderilendir (GitHub herhangi birini kabul eder; boşsa `"x-access-token"` kullanılır). `login` gösterim içindir,
  örneğin GitHub hesap adı.

## Dönüş değeri

`Promise<void>`.

## Örnek

```ts
import { saveToken, githubUser } from "march/git";
import { createVault } from "march/vault";

const vault = createVault();

async function signIn(token: string) {
  // Check the token first, then keep it with the account name for display
  const me = await githubUser({ token });
  await saveToken(vault, "github.com", { token, login: me.login });
}
```

## Sık yapılan hatalar

- Kasa kilitliyken kaydetmek: çağrı başarısız olur; önce aç (`vault.unlock(passphrase)`).
- "Kolaylık olsun" diye belirteci ayrıca `localStorage`'a koymak.
- `host` olarak tam URL vermek: `vaultAuth` bulamaz. `hostOf(url)` kullan.
