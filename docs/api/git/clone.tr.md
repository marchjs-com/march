`clone`, uzak bir depoyu bir dosya sistemine kopyalar: yeni bir depo oluşturur, uzak adresi `origin` olarak hatırlar,
geçmişi indirir ve varsayılan dalı çıkarır (checkout); böylece dosyalar klasörde belirir. `git clone`'dur ve tarayıcıda
herhangi bir `march/fs` dosya sistemi üzerinde (bellek, IndexedDB, OPFS, kullanıcının diskindeki klasör) çalışır.

## Ne zaman kullanılır

- GitHub'dan ya da herhangi bir git sunucusundan bir projeyi uygulamaya almak: **clone**.
- Klasörde zaten bir depo var: `openRepo`. Yeni boş bir depo: `initRepo`.
- Var olan bir klonu güncellemek: `fetchRemote` ya da `pull`.

## Nasıl çalışır

Sırasıyla çalıştırır: `o.dir` içinde `initRepo` (varsayılan `"/"`; orada zaten depo varsa `"exists"` kodlu `GitError`
fırlatır), `repo.addRemote(remote, url)`, `fetchRemote` (tüm geçmiş ya da son `depth` commit), sonra HEAD'i ve yerel bir
dalı uzak dala yöneltir, o dalın upstream'ini ayarlar (`pull` ve `push` nereye gideceğini bilsin) ve dosyalar klasöre
yazılsın diye sert sıfırlama (hard reset) yapar. `branch` hangi dalın çıkarılacağını seçer; yoksa sunucunun varsayılanı
kullanılır. Boş uzak depo, o dal adıyla boş bir depo bırakır. Yarıda başarısız olursa (ağ, yanlış kimlik bilgisi) yarım
kalan `.git` yeniden silinir; doğrudan tekrar deneyebilirsin.

Bir sayfada GitHub için `corsProxy: GITHUB_PROXY` gerekir. Kimlik bilgileri `auth(url, attempt)` ile gelir; önce
attempt 0 ile (kayıtlı bilgiler sessizce), sunucu 401 ya da 403 verdikten sonra 1, 2 ile çağrılır; böylece bir giriş
penceresi sorabilir. Bunu `march/vault` ile yapmak için `vaultAuth(vault, ask)` ver. URL'nin içindeki kimlik bilgileri
önce kullanılır, yalnız bu klon için: `.git/config` içine yazılan uzak URL'den bunlar çıkarılır, sonraki `fetchRemote`,
`pull` ve `push` `auth` ile giriş yapar. Yine de URL'ye belirteç koymak yerine `auth`'u tercih et.

## Parametreler

`fs: FileSystem`, `url: string` ve `o`:

- `dir?`: depo klasörü (RepoOptions), varsayılan `"/"`. `author?: { name, email }`: sonraki commit'ler için.
  `now?: () => number`: testler için saat.
- `branch?: string`: çıkarılacak dal. `depth?: number`: sığ klon. `remote?: string`: uzak adı, varsayılan `"origin"`.
- `auth`, `corsProxy`, `http`, `onProgress`, `onMessage`, `signal`: yukarıda anlatıldı; `onProgress` aşamaları
  `connecting`, `receiving`, `indexing`, `checking out`, `done`; `signal` iptal eder.

## Dönüş değeri

`Promise<Repo>`: kullanıma hazır. `GitError` fırlatır: `"auth"`, `"network"`, `"notfound"` (böyle bir depo yok), `"exists"`.

## Örnek

```ts
import { clone, vaultAuth, GITHUB_PROXY } from "march/git";
import { memoryFs } from "march/fs";

const fs = memoryFs();
const repo = await clone(fs, "https://github.com/owner/repo.git", {
  corsProxy: GITHUB_PROXY,
  auth: vaultAuth(vault, askForToken),
  author: { name: "Ada", email: "ada@example.com" },
  depth: 1,                                     // latest commit only: fast
  onProgress: (p) => console.log(p.phase, p.loaded, p.total),
});
console.log(repo.branch(), await fs.readdir("/"));
```

## Sık yapılan hatalar

- Bir sayfada GitHub için `corsProxy` vermeyi unutmak.
- Zaten `.git` olan bir klasöre klonlamak: `"exists"` ile başarısız olur.
- `author`'u vermeyip ilk commit'te `"invalid"` ("Set an author") hatası almak; burada ya da `.git/config` içinde ayarla.
