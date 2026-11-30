`createPullRequest`, GitHub'da bir pull request açar: bir daldaki (`head`) işin başka bir dala (`base`) birleştirilmesi
için istek. "Dal aç, commit'le, push et, inceleme iste" akışını uygulamandan çıkmadan tamamlar.

## Ne zaman kullanılır

- `push` bir dalı gönderdikten sonra, birleştirilmesini istemek için: **createPullRequest**.
- Hangi pull request'lerin zaten var olduğunu görmek: `listPullRequests`.
- Yerel deponda iki dalı birleştirmek: `repo.merge(ref)`; GitHub ile ilgisi yoktur.

## Nasıl çalışır

Başlık, dal adları, açıklama ve taslak bayrağıyla `POST /repos/<owner>/<repo>/pulls` gönderir. `head` içindeki dal
GitHub'da zaten var olmalıdır; önce push et, pull request oluşturmak hiçbir şey yüklemez. Bir fork'taki dal için `head`'i
`"user:branch"` yaz. Hiçbir şey birleştirilmez: istek yalnızca inceleme için görünür olur. Hatalar `GitError`'dır:
GitHub'ın mesajında açıkladığı sorunlar için `"invalid"` (HTTP 422), örneğin iki dal arasında commit olmaması ya da o çift
için zaten açık bir pull request bulunması; depo yoksa ya da belirteç göremiyorsa `"notfound"`; hatalı belirteç ya da eksik
izin için `"auth"`.

## Parametreler

`o: GitHubOptions & { owner, repo, title, head, base, body?, draft? }`:

- `token`, `api?`, `fetch?`, `signal?`: `githubUser`'daki gibi.
- `owner: string`, `repo: string`: hedef depo (`parseGithubUrl`'den).
- `title: string`: pull request başlığı.
- `head: string`: değişiklikleri taşıyan dal.
- `base: string`: birleştirilecek dal; genellikle varsayılan dal.
- `body?: string`: açıklama (Markdown); varsayılan boş.
- `draft?: boolean`: taslak olarak aç; varsayılan `false`.

## Dönüş değeri

`Promise<GitHubPull>`: `{ number, title, state, draft, htmlUrl, head, base, user }`; `htmlUrl` kullanıcıya gösterilecek
sayfadır.

## Örnek

```ts
import { createPullRequest, push, parseGithubUrl, GITHUB_PROXY, vaultAuth } from "march/git";

const remote = parseGithubUrl((await repo.getConfig("remote.origin.url")) ?? "");
const branch = await repo.currentBranch();

if (remote && branch) {
  await push(repo, { corsProxy: GITHUB_PROXY, auth: vaultAuth(vault), setUpstream: true });
  const pr = await createPullRequest({ token, ...remote, title: "Fix the footer", head: branch, base: "main", draft: true });
  console.log("Review it at", pr.htmlUrl);
}
```

## Sık yapılan hatalar

- Push etmeden önce çağırmak: GitHub dalın var olmadığını söyler.
- Base dalın kendisinden ya da yeni commit'i olmayan bir daldan pull request açmak.
- Deponun varsayılan dalı farklıyken `base`'i `"main"` diye sabitlemek (`GitHubRepo.defaultBranch`).
