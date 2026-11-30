`createGithubRepo`, GitHub'da giriş yapmış kullanıcı ya da bir kuruluş için yeni ve boş bir depo oluşturur. Yerel bir
projeyi push edilebilir hale getiren adımdır: depoyu oluştur, `origin` olarak ekle, push et.

## Ne zaman kullanılır

- Yalnızca yerelde var olan bir proje için "GitHub'da yayınla": **createGithubRepo**, ardından
  `repo.addRemote("origin", cloneUrl)` ve `push(repo, { setUpstream: true, … })`.
- Zaten var olan bir depoyla çalışmak: bulmak için `githubRepos`, almak için `clone`.
- Başkasının deposunun kopyası (fork): burada sağlanmaz.

## Nasıl çalışır

`POST /user/repos` gönderir; `org` verilirse `POST /orgs/<org>/repos`. İstek ad, açıklama ve görünürlüğü taşır. Depo
**boş** oluşturulur (`auto_init: false`: README, lisans ya da `.gitignore` yok); böylece ilk push ayrışan geçmiş yüzünden
reddedilmez. Varsayılan **özeldir**: herkese açık için `private: false` ver. GitHub'ın reddi `GitError` olarak gelir:
ad alınmış ya da hatalıysa (HTTP 422) `"invalid"` kodu (mesaj GitHub'ın nedenidir, örneğin "name already exists on this
account"), belirteçte yetki yoksa `"auth"` (`repo` kapsamı ya da ince ayarlı "Administration" izni gerekir; kuruluşta
oluşturmak için kuruluşun onayı da gerekir), bilinmeyen `org` için `"notfound"`.

## Parametreler

`o: GitHubOptions & { name, description?, private?, org? }`:

- `token`, `api?`, `fetch?`, `signal?`: `githubUser`'daki gibi.
- `name: string`: depo adı.
- `description?: string`: GitHub'da gösterilir; varsayılan boş.
- `private?: boolean`: varsayılan `true`.
- `org?: string`: kullanıcı yerine bu kuruluşun altında oluştur.

## Dönüş değeri

`Promise<GitHubRepo>`: yeni depo; `cloneUrl`'ini uzak adres olarak kullan.

## Örnek

```ts
import { createGithubRepo, push, GITHUB_PROXY, vaultAuth } from "march/git";

const created = await createGithubRepo({ token, name: "my-site", description: "Made with March", private: true });

await repo.addRemote("origin", created.cloneUrl);
await push(repo, { corsProxy: GITHUB_PROXY, auth: vaultAuth(vault), setUpstream: true });
console.log("Published:", created.htmlUrl);
```

## Sık yapılan hatalar

- README beklemek. Depo bilerek boştur; ilk commit'ini kendin push et.
- `private`'ın varsayılanının true olduğunu unutmak: herkese açık site bekleyen kullanıcı özel depo alır.
- Hiç commit yokken push etmek: gönderilecek bir şey yoktur.
