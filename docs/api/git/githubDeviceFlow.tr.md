`githubDeviceFlow`, kullanıcının hiç belirteç (token) yapıştırmadan GitHub'a giriş yapmasını sağlar. Akışı başlatırsın,
kullanıcıya kısa bir kod gösterirsin; kullanıcı bu kodu kendi tarayıcı sekmesinde github.com/login/device adresine yazar,
onaylar ve uygulaman bir belirteç alır. OAuth istemci gizlisini tutacak kendi sunucusu olmayan uygulamalar için tasarlanmış
bir giriş yöntemidir.

## Ne zaman kullanılır

- Yalnızca istemci tarafındaki bir uygulamada "GitHub ile giriş yap" düğmesi: **githubDeviceFlow**.
- Kullanıcının zaten kişisel erişim belirteci var: yapıştırabilir; `githubUser` ile doğrula.
- Yönlendirmeli, sunucu taraflı OAuth: burada kapsam dışı.

GitHub'da **Device Flow etkin** kayıtlı bir OAuth uygulaması gerekir; herkese açık `clientId`'si buraya girilir. Gizli
anahtar kullanılmaz.

## Nasıl çalışır

Çağırınca akış başlar (`/login/device/code` isteği) ve iki adımda kullandığın bir nesneyle çözülür:

1. `userCode` ve `verificationUri` değerlerini (github.com/login/device) kullanıcıya göster; kullanıcı adresi açıp kodu yazar.
2. `poll()` çağır. `interval` saniye (GitHub'ın değeri, varsayılan 5) bekler, `/login/oauth/access_token`'a sorar ve
   kullanıcı onaylayana kadar (belirteçle çözülür), yavaşlamasını isteyene kadar (5 sn daha bekler) ya da kod
   `expiresIn` saniye sonra sona erene kadar tekrarlar. Kullanıcı reddederse, kodun süresi dolarsa, GitHub başka bir hata
   dönerse ya da `signal` iptal ederse (her beklemeden sonra denetlenir, "Sign-in cancelled") `"auth"` kodlu bir
   `GitError` ile reddedilir.

github.com'un giriş uç noktalarında CORS yoktur; bu yüzden sayfada `corsProxy: GITHUB_PROXY` ver; istekler
`<proxy>/github.com/login/…` adresine gider. Belirteç yalnızca sana döner: `saveToken` ile sakla.

## Parametreler

`o`:

- `clientId: string`: OAuth uygulamasının istemci kimliği.
- `scope?: string`: varsayılan `"repo"` (özel depoları okuma ve yazma). Gereken en azını iste.
- `corsProxy?: string`: tarayıcı sayfasında gerekir.
- `fetch?`, `signal?`: özel fetch; bütün girişi iptal etmek için.

## Dönüş değeri

`Promise<{ userCode, verificationUri, expiresIn, poll }>`: gösterilecek `userCode` (string), açılacak `verificationUri`
(string), `expiresIn` (saniye) ve erişim belirteciyle çözülen `poll(): Promise<string>`.

## Örnek

```ts
import { githubDeviceFlow, githubUser, saveToken, GITHUB_PROXY } from "march/git";

const flow = await githubDeviceFlow({ clientId: "Iv1.abc123", corsProxy: GITHUB_PROXY });

// Tell the user what to do, then wait for them
showDialog(`Open ${flow.verificationUri} and enter ${flow.userCode}`);
const token = await flow.poll();

const me = await githubUser({ token });
await saveToken(vault, "github.com", { token, login: me.login });
```

## Sık yapılan hatalar

- OAuth uygulaması ayarlarında Device Flow'u etkinleştirmeyi unutmak: başlatma `"auth"` hatasıyla başarısız olur.
- Sayfada `corsProxy` vermemek: tarayıcı isteği engeller.
- `poll()`'u iki kez çağırmak ya da pencere kapandıktan sonra çalışır bırakmak; bir `AbortSignal` ver ve iptal et.
