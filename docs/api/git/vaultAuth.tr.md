`vaultAuth`, `clone`, `fetchRemote`, `pull`, `push` ve `listRemote`'un kabul ettiği `auth` geri çağrısını, belirteçleri
(token) kasadan alacak şekilde kurar. Uzak sunucu ilk kez kimlik bilgisi istediğinde o sunucu için kayıtlı belirteci
verir; sunucu yine hayır derse ya da hiçbir şey kayıtlı değilse senin giriş pencereni gösterebilir ve kullanıcının
yazdığını hatırlar.

## Ne zaman kullanılır

- Oturum gerektiren bir uzak sunucuyla konuşan her uygulama (özel depolar, her push): `auth: vaultAuth(vault, ask)`.
- Kodda ya da testte bilinen sabit bir belirteç: geri çağrıyı kendin yaz, `auth: () => ({ username: "x", password: token })`.
- Herkese açık klonlar için `auth` hiç gerekmez.

## Nasıl çalışır

`vaultAuth(vault, ask?)`, `(url, attempt) => Promise<Credentials | undefined>` döndürür. March bir istek kimlik bilgisi
gerektirdiğinde bunu çağırır, `attempt`'i 0'dan sayar ve birkaç denemeden sonra vazgeçer:

1. `attempt === 0`: `hostOf(url)` için kayıtlı belirteci `readToken` ile okur. Varsa soru sormadan kullanılır.
2. `attempt > 0` (uzak sunucu son kimlik bilgisini reddetti ya da hiçbiri kayıtlı değildi): `ask` verdiysen sunucu adıyla
   çağrılır. Döndürdüğü `saveToken` ile kaydedilir ve kullanılır. `ask` `undefined` döndürürse (kullanıcı vazgeçti)
   geri çağrı da `undefined` döndürür ve işlem `"auth"` kodlu bir `GitError` ile başarısız olur.
3. Sonuç `{ username, password }`'dür: `username` kayıtlı olan ya da `"x-access-token"`'dır (GitHub'ın belirteçle
   beklediği), `password` belirteçtir.

`ask` yoksa reddedilen ya da eksik belirteç doğrudan başarısız olur. Okuma ve kaydetme için kasa açık olmalıdır.

## Parametreler

- `vault: TokenStore`: bir `march/vault` kasası.
- `ask?: (host: string) => Promise<SavedToken | undefined>`: `host` için giriş arayüzünü gösterir ve `{ token, username? }`
  döndürür; vazgeçilirse `undefined`.

## Dönüş değeri

`(url: string, attempt: number) => Promise<Credentials | undefined>`: `auth` olarak ver.

## Örnek

```ts
import { clone, push, vaultAuth, GITHUB_PROXY } from "march/git";
import { createVault } from "march/vault";

const vault = createVault();

// Your own dialog: resolves with { token } or undefined when closed
const ask = (host: string) => openTokenDialog(host);

const auth = vaultAuth(vault, ask);
const repo = await clone(fs, "https://github.com/owner/private.git", { corsProxy: GITHUB_PROXY, auth });
await push(repo, { corsProxy: GITHUB_PROXY, auth });   // uses the token saved by the clone
```

## Sık yapılan hatalar

- Kasayı önce açmamak: okuma bir şey bulamaz ve kullanıcıya her seferinde sorulur.
- `ask`'ın `token` alanı boş ya da yanlış bir belirteç döndürmesi: sonraki deneme yeniden sorar, deneme sınırına kadar.
- Geri çağrının sonucunu vermek: `auth: vaultAuth(vault)` doğru, `vaultAuth(vault)(…)` değil.
