`parseGithubUrl`, kullanıcının bir GitHub deposunu adlandırmak için yapıştırdığı metni alır ve sahibini ve depo adını
döndürür; metin bir GitHub deposu değilse `undefined` verir. İnsanların gerçekten yapıştırdığı biçimleri kabul eder;
böylece tek bir giriş kutusu hepsini alabilir.

## Ne zaman kullanılır

- Yazılanı anlaması gereken bir "GitHub'dan klonla" kutusu ya da "Depo aç" komutu: **parseGithubUrl**.
- `owner` ve `repo` alanlarını ayrı isteyen `createPullRequest` ya da `listPullRequests` çağrısı: deponun uzak URL'sini
  bununla ayır.
- Belirteç saklamak için herhangi bir URL'nin sunucusunu almak: **hostOf**.

## Nasıl çalışır

Sunucu adında büyük/küçük harfe duyarlı tek bir düzenli ifade, metni önce kırpar ve şunları kabul eder:

- `https://github.com/owner/repo`; `.git` ve sondaki `/` olsa da olmasa da; `http://` de olur; gömülü kimlik bilgileri
  (`https://token@github.com/…`) atlanır.
- `git@github.com:owner/repo.git` (SSH biçimi).
- `owner/repo` kısa biçimi.

Sahip ve depo adı harf, rakam, `_`, `.` ve `-` içerebilir. Addaki `.git` soneki kaldırılır. Başka her şey `undefined`
döndürür: başka bir sunucu (`gitlab.com/…`), daha derin bir yol (`github.com/owner/repo/tree/main` eşleşmez) ya da boş
metin. Deponun var olup olmadığını denetlemez.

## Parametreler

- `url: string`: yapıştırılan metin.

## Dönüş değeri

`{ owner: string; repo: string } | undefined`.

## Örnek

```ts
import { parseGithubUrl, listPullRequests } from "march/git";

parseGithubUrl("https://github.com/tlghn/march.git");   // { owner: "tlghn", repo: "march" }
parseGithubUrl("git@github.com:tlghn/march.git");       // { owner: "tlghn", repo: "march" }
parseGithubUrl("tlghn/march");                          // { owner: "tlghn", repo: "march" }
parseGithubUrl("https://gitlab.com/a/b");               // undefined

const target = parseGithubUrl(await repo.getConfig("remote.origin.url") ?? "");
if (target) await listPullRequests({ token, ...target });
```

## Sık yapılan hatalar

- Eşleşmeyi deponun var olduğunun ya da erişilebildiğinin kanıtı saymak; yalnızca metin denetlendi.
- `/tree/main/...` ya da `/pull/12` içeren bir sayfa URL'sini vermek. Eşleşmezler; önce `owner/repo`'ya kırp.
- GitHub Enterprise sunucuları için kullanmak: yalnızca `github.com` tanınır (kısa `owner/repo` biçiminde sunucu yoktur).
