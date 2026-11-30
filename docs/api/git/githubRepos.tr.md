`githubRepos`, giriş yapmış GitHub kullanıcısının depolarını, en son push edilen önce olacak şekilde listeler. "Açılacak
depoyu seç" listesini besler; her öğe doğrudan `clone`'a verebileceğin klon URL'sini taşır.

## Ne zaman kullanılır

- Girişten sonra depo seçici: **githubRepos**, ardından seçilen için `clone(fs, repo.cloneUrl, …)`.
- Sahibini bildiğin tek bir depoyu adıyla bulmak: `parseGithubUrl` ve kendi durumun; burada arama çağrısı yok.
- Bir deponun pull request'leri: `listPullRequests`.

## Nasıl çalışır

`GET /user/repos?sort=pushed&per_page=<perPage>&page=<page>` isteği gönderir. Bu, belirtecin erişebildiği depoları
döndürür: kullanıcının kendi depoları, ortak çalıştığı depolar ve kuruluş depoları; belirtecin kapsamına göre herkese
açık ve özel olanlar. Sayfalar 1'den başlar, `perPage` varsayılan 50'dir (GitHub'ın üst sınırı 100). Toplam sayı yoktur:
hepsini yüklemek için `perPage`'den az öğe gelene kadar sonraki sayfayı iste. Hatalar `GitError`'dır: hatalı belirteç ya da
hız sınırı için `"auth"`, bağlantı sorunu için `"network"`.

## Parametreler

`o: GitHubOptions & { page?, perPage? }`:

- `token`, `api?`, `fetch?`, `signal?`: `githubUser`'daki gibi.
- `page?: number`: hangi sayfa, varsayılan 1.
- `perPage?: number`: sayfa başına öğe, varsayılan 50.

## Dönüş değeri

`Promise<GitHubRepo[]>`. Her öğe `{ name, fullName, private, cloneUrl, htmlUrl, defaultBranch, description, updatedAt }`
biçimindedir: `fullName` `"owner/name"`dir, `cloneUrl` `.git` ile biter ve `clone`'un aldığı değerdir, `htmlUrl`
tarayıcıdaki sayfadır, `description` boşsa null'dır, `updatedAt` ISO tarih string'idir.

## Örnek

```ts
import { githubRepos, clone, vaultAuth, GITHUB_PROXY } from "march/git";

let $repos: GitHubRepo[] = [];

async function load(token: string) {
  $repos = await githubRepos({ token, perPage: 30 });   // newest push first
}

async function open(r: GitHubRepo) {
  // The vault already holds the same token, so clone does not ask again
  return clone(fs, r.cloneUrl, { corsProxy: GITHUB_PROXY, auth: vaultAuth(vault), branch: r.defaultBranch });
}
```

## Sık yapılan hatalar

- Tek çağrının her şeyi döndürdüğünü sanmak. Bir sayfa döner.
- Göstermeden önce listeyi ada göre sıralayıp kullanıcıların beklediği "son push" sırasını kaybetmek.
- `clone`'a `htmlUrl` vermek. `cloneUrl` (`.git` URL'si) kullan.
