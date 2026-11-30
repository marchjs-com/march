`forgetToken`, bir git sunucusu için kasada kayıtlı oturumu siler. `march/git`'in "çıkış yap"ıdır: ardından `readToken`
`undefined` döndürür, `vaultAuth` gönderecek bir şey bulamaz ve bir sonraki klonlama ya da push kullanıcıya yeniden sorar.

## Ne zaman kullanılır

- "Çıkış yap" düğmesi ya da sunucu belirtecin artık geçerli olmadığını söyledikten sonra (`GitError` kodu `"auth"`)
  temiz başlamak istediğinde: **forgetToken**.
- Belirteci yenisiyle değiştirmek: `saveToken` çağırman yeter, üzerine yazar.
- Kasanın tuttuğu her şeyi (yapay zekâ anahtarları ve diğer gizliler dahil) silmek: bu kasanın kendi `reset()`'idir; burada
  istediğinden çok daha fazlasıdır.

## Nasıl çalışır

Kasadan `git:<host>` adlı girdiyi kaldırır ve bu bitince çözülür. Var olmayan girdiyi silmek zararsızdır. Yalnızca o
sunucuya dokunulur: `github.com`'u unuttuğunda `gitlab.com` belirteci kalır. Belirteci sunucuda iptal etmez; kullanıcı
sağlayıcının ayarlarından silene kadar bir kopyası olan herkes için çalışmaya devam eder (GitHub için: Settings,
Developer settings, Personal access tokens). Kullanıcı ortak bir bilgisayarda olabilirse çıkış penceresinde bunu söyle.
Kasaya yapılan tüm yazmalar gibi kasanın açık olmasını gerektirir.

## Parametreler

- `vault: TokenStore`: belirteci tutan kasa.
- `host: string`: anahtar; genellikle `hostOf(url)`.

## Dönüş değeri

`Promise<void>`.

## Örnek

```ts
import { forgetToken, hostOf } from "march/git";

async function signOut(vault: TokenStore, repoUrl: string) {
  await forgetToken(vault, hostOf(repoUrl));
  // Next push or pull will ask for a token again through your `ask` callback
}
```

## Sık yapılan hatalar

- Unutulunca belirtecin öldüğünü sanmak. Yalnızca kasadan gitti; emin olmak için sağlayıcıda iptal et.
- Yanlış anahtarla (tam URL) çağırıp hiçbir şeyin değişmediğini görmek. `hostOf` kullan.
- Kasa kilitliyken çağırmak.
