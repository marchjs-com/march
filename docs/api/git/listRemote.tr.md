`listRemote`, bir git sunucusuna hiçbir nesne indirmeden elinde ne olduğunu sorar: her dal ve etiketi, işaret ettikleri
commit'le, varsayılan dalı ve sunucunun neleri desteklediğini. `git ls-remote`'dur. Klonlamadan önce bakmak, bir URL'nin
ve kimlik bilgilerinin çalıştığını denetlemek ya da bir pencerede dal listesi sunmak için kullan.

## Ne zaman kullanılır

- "Bu URL bir git deposu mu ve hangi dalları var?": **listRemote**.
- İçeriği almak: `clone` (yeni klasör) ya da `fetchRemote` (var olan depo).
- Zaten klonladığın deponun dalları: `repo.branches()` (yerel veri, ağ yok).

## Nasıl çalışır

Git'in smart HTTP protokolü (sürüm 1) üzerinden `GET <url>/info/refs?service=git-upload-pack` gönderir ve cevabı
ayrıştırır: ilk satır sunucunun yeteneklerini taşır, sonraki her satır `<oid> <ref adı>`'dır. Açıklamalı (annotated)
etiketler tel biçiminde iki kez görünür (`v1` ve `v1^{}`); ikincisi birincinin `peeled` alanı olur, yani etiketin sonunda
işaret ettiği commit. `head`, sunucunun `symref=HEAD:` yeteneğinden gelen varsayılan daldır (örneğin `"refs/heads/main"`).
Cevap hiç git duyurusu değilse `GitError("network", "... did not answer as a git server")` fırlatır. Kimlik doğrulama
`clone`'da anlatıldığı gibi `o.auth` ile denenir; URL'ye gömülü kimlik bilgileri (`https://user:token@host/…`) önce
kullanılır ve görünen URL'nin parçası olarak gönderilmez.

## Parametreler

- `url: string`: depo URL'si (sondaki `/` yok sayılır).
- `o: RemoteOptions = {}`: `auth`, `corsProxy`, `http`, `onProgress`, `onMessage`, `signal`; bkz. `clone`.
- `service = "git-upload-pack"`: bir push'u nelerin beklediğini görmek için `"git-receive-pack"` ver (`push` bunu kendisi yapar).

## Dönüş değeri

`Promise<RemoteInfo>`:

- `refs: RemoteRef[]`: tam adlarla `{ name, oid, peeled? }` (`refs/heads/main`, `refs/tags/v1`).
- `head?: string`: sunucu söylüyorsa varsayılan dal ref'i.
- `caps: Set<string>`: `"side-band-64k"`, `"shallow"`, `"ofs-delta"` gibi yetenek adları.

## Örnek

```ts
import { listRemote, GITHUB_PROXY } from "march/git";

const info = await listRemote("https://github.com/owner/repo.git", { corsProxy: GITHUB_PROXY });

const branches = info.refs
  .filter((r) => r.name.startsWith("refs/heads/"))
  .map((r) => r.name.slice("refs/heads/".length));
console.log(branches, "default:", info.head?.replace("refs/heads/", ""));
// Shallow clones need server support
console.log(info.caps.has("shallow"));
```

## Sık yapılan hatalar

- Bir sayfada GitHub için `corsProxy` olmadan bağlantı denetimi olarak kullanmak: tarayıcı engeller.
- Kısa adlar beklemek. `refs` tam ref adlarını tutar.
- Boş depoyu hata saymak: yeteneklerle ve hiç ref olmadan cevap verir.
