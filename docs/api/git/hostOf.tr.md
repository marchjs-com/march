`hostOf`, bir URL'nin sunucu (host) kısmını döndürür: `hostOf("https://github.com/owner/repo.git")` sonucu
`"github.com"` olur. March bunu bir git belirtecinin (token) saklandığı anahtar olarak kullanır; böylece tek bir kayıtlı
oturum, o sunucudaki bütün depoları kapsar.

## Ne zaman kullanılır

- Bir depo URL'sinden `saveToken`, `readToken` ve `forgetToken` için `host` argümanını üretmek: **hostOf**.
- Bir klon URL'sinin hangi oturumu gerektirdiğini söylemek (belirteç istemeden önce "github.com'a giriş yap" göstermek).
- Bir GitHub URL'sinin sahibini ve depo adını almak: bu `parseGithubUrl`'in işidir, bunun değil.

## Nasıl çalışır

Metni `new URL(url)` ile ayrıştırır ve `host`'unu döndürür: sunucu adı, varsa port ile birlikte
(`"git.example.com:8443"`; şemanın varsayılan portu düşer). Metin geçerli bir mutlak URL değilse, örneğin zaten
`"github.com"` ya da `"owner/repo"` gibi çıplak bir sunucuysa hata fırlatmaz, metni olduğu gibi döndürür.
`https://me:secret@host/…` gibi bir URL'nin kullanıcı adı ve parolası sunucunun parçası değildir; bu yüzden sonuç
göstermek ve saklama anahtarı yapmak için güvenlidir.

## Parametreler

- `url: string`: bir URL ya da sunucu adı.

## Dönüş değeri

`string`: sunucu (varsa portuyla) ya da ayrıştırılamadıysa girdi.

## Örnek

```ts
import { hostOf, readToken } from "march/git";

hostOf("https://github.com/owner/repo.git");   // "github.com"
hostOf("https://git.example.com:8443/x.git");  // "git.example.com:8443"
hostOf("github.com");                          // "github.com" (not a URL: returned as is)

// Is there already a saved sign-in for this repository's host?
const saved = await readToken(vault, hostOf(repoUrl));
if (!saved) showSignIn(hostOf(repoUrl));
```

## Sık yapılan hatalar

- `"owner/repo"` için sunucu çıkmasını beklemek. URL olmadığı için değişmeden geri gelir.
- Kasada sunucuları karıştırmak: anahtarı her zaman `hostOf` ile türet; böylece `github.com` ve `https://github.com/…`
  aynı kayda düşer.
