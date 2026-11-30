`githubUser`, GitHub'a bir belirtecin (token) kime ait olduğunu sorar ve hesabın kullanıcı adını, görünen adını ve avatarını
döndürür. Kullanıcının yapıştırdığı belirtecin gerçekten çalışıp çalışmadığını denetlemenin ve yanında "… olarak giriş
yapıldı" göstermenin en ucuz yoludur.

## Ne zaman kullanılır

- Bir belirteci kaydetmeden (`saveToken`) önce doğrulamak ve hesabı göstermek: **githubUser**.
- Hesabın depolarını listelemek: `githubRepos`. Depo oluşturmak: `createGithubRepo`.
- Belirteç yapıştırmadan giriş yapmak: `githubDeviceFlow`, ardından dönen belirteçle `githubUser` çağır.

## Nasıl çalışır

`https://api.github.com`'a (GitHub Enterprise için kendi `api` tabanına) `Authorization: Bearer <token>` ile
`GET /user` gönderir. api.github.com CORS'u kendisi yanıtlar; git'in kendi uç noktalarından farklı olarak vekil gerekmez.
Belirteç yalnızca bu başlığa konur: asla URL'ye, log'a ya da depolamaya değil. Hatalar `GitError` olarak fırlatılır:
GitHub belirteci reddettiğinde (401) ya da isteği geri çevirdiğinde (403, 429 hız sınırı; mesaj GitHub'ın kendisinindir)
kod `"auth"`, GitHub'a ulaşılamadığında `"network"`.

## Parametreler

`o: GitHubOptions`:

- `token: string`: kişisel erişim belirteci ya da OAuth belirteci.
- `api?: string`: API tabanı, varsayılan `"https://api.github.com"`; Enterprise için `"https://ghe.example/api/v3"`.
- `fetch?: typeof fetch`: kendi fetch'in (testler, farklı bir aktarım).
- `signal?: AbortSignal`: isteği iptal eder.

## Dönüş değeri

`Promise<{ login: string; name: string | null; avatarUrl: string }>`: kullanıcı adı (`login`), görünen ad (hesapta yoksa
null) ve resim URL'si.

## Örnek

```ts
import { githubUser, saveToken, GitError } from "march/git";

async function connect(token: string) {
  try {
    const me = await githubUser({ token });
    await saveToken(vault, "github.com", { token, login: me.login });
    return me;   // { login: "ada", name: "Ada Lovelace", avatarUrl: "https://…" }
  } catch (e) {
    if (e instanceof GitError && e.code === "auth") return undefined;   // wrong or expired token
    throw e;
  }
}
```

## Sık yapılan hatalar

- `"auth"` kodunu her zaman "kötü belirteç" saymak: 403 hız sınırı ya da kuruluş politikası da olabilir; `e.message`'ı göster.
- Her render'da çağırmak. Belirteç girildiğinde ya da uygulama açıldığında çağır, sonucu sakla.
- `name`'i kimlik olarak kullanmak: null olabilir ve değişebilir; `login` kullan.
