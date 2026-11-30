`listPullRequests`, bir GitHub deposunun pull request'lerini döndürür: varsayılan olarak açık olanları, istersen
kapalıları ya da hepsini. Uygulaman içinde bir inceleme listesini ya da başka birini açmadan önce "bu dalın zaten pull
request'i var mı?" kontrolünü besler.

## Ne zaman kullanılır

- Pull request paneli: **listPullRequests**; her öğenin `htmlUrl`'sini bağlantı yap.
- Bir tane açmak: `createPullRequest`.
- Yerel dal bilgisi (önde / geride): bu GitHub değil, `repo.branches()`'tır.

## Nasıl çalışır

`GET /repos/<owner>/<repo>/pulls?state=<state>&per_page=50` gönderir; GitHub'ın varsayılan sıralamasıyla ilk **50**
pull request döner (en yeni önce). Sayfalama seçeneği yoktur; çok yoğun bir depo 50'de kesilir. Ham sonuçlar küçük
`GitHubPull` biçimine indirilir. Hatalar `GitError`'dır: depo yoksa ya da belirteç göremiyorsa `"notfound"` (GitHub,
okuma iznin olmayan özel depolar için 404 verir), hatalı belirteç ya da hız sınırı için `"auth"`, bağlantı sorunu için
`"network"`.

## Parametreler

`o: GitHubOptions & { owner, repo, state? }`:

- `token`, `api?`, `fetch?`, `signal?`: `githubUser`'daki gibi.
- `owner: string`, `repo: string`: depo.
- `state?: "open" | "closed" | "all"`: varsayılan `"open"`. Birleştirilmiş pull request `"closed"` sayılır.

## Dönüş değeri

`Promise<GitHubPull[]>`. Her öğe: `{ number, title, state, draft, htmlUrl, head, base, user }`: `head` ve `base` dal
adlarıdır, `user` yazarın kullanıcı adıdır, `draft` her zaman boolean'dır (GitHub göndermezse false).

## Örnek

```ts
import { listPullRequests, parseGithubUrl } from "march/git";

// Does the current branch already have an open pull request?
async function existingFor(branch: string) {
  const target = parseGithubUrl((await repo.getConfig("remote.origin.url")) ?? "");
  if (!target) return undefined;
  const open = await listPullRequests({ token, ...target, state: "open" });
  return open.find((p) => p.head === branch);   // undefined: safe to open a new one
}
```

## Sık yapılan hatalar

- Büyük bir deponun bütün pull request'lerini beklemek: yalnızca ilk 50 gelir.
- `state: "closed"`'ı "birleştirilmemiş" diye okumak: birleştirilenler de kapalıdır ve bu biçimde birleştirildi bayrağı yoktur.
- Fork'lardan gelen pull request'lerde `head`'i karşılaştırmak: yalnızca dal adını taşır, fork sahibini değil.
