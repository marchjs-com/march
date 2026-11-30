`Repo`, bir `march/fs` dosya sistemindeki tek bir git deposudur ve `march/git`'te çalıştığın nesnedir. Hazırlar (stage) ve
commit'ler, neyin değiştiğini gösterir, dal ve etiket oluşturur, birleştirir, rebase eder, stash'ler, satırların blame'ini
çıkarır ve uzakları tutar. Deponun durumunu ayrıca sinyal olarak sunar; bir commit, checkout ya da fetch bir şeyi
değiştirdiğinde kaynak denetimi paneli kendiliğinden yeniden çizilir. Diskteki biçim git'in kendisidir: burada çalıştığın
klasör masaüstü git'te açılır, tersi de geçerlidir.

## Ne zaman kullanılır

`new Repo(...)` yazman nadirdir. Bir `Repo`'yu `initRepo` (yeni), `openRepo` (var olan) ya da `clone` (uzaktan) ile al,
sonra metotlarını çağır. Uzaklarla `Repo` alan `fetchRemote`, `pull` ve `push` ile konuş. Düşük seviyeli nesne işleri
(`hashObject`, `encodeTree` …) araçlar içindir; uygulama kodu bu seviyede yaşar.

## Nasıl çalışır

**Canlı durum** (sinyaller; `effect`, `computed` ya da JSX içinde çağır, arayüz izler):

- `repo.branch()`: geçerli dal adı; HEAD ayrıksa `null`.
- `repo.head()`: HEAD'in gösterdiği commit kimliği; ilk commit'ten önce `null`.
- `repo.changes()`: `FileChange[]`, her biri `{ path, staged?, unstaged?, conflicted? }`; `staged` `"added" | "modified" |
  "deleted"` (index'in HEAD'e göre durumu), `unstaged` `"modified" | "deleted" | "untracked"` (klasörün index'e göre durumu).
- `repo.status()`: dosya gezgini rozetleri için yol → durum `Map`'i (`"modified"`, `"added"`, `"untracked"`, `"conflicted"` …).
- `repo.operation()`: çakışmada duran bir merge, rebase ya da cherry-pick (`{ kind, … }`), yoksa `null`.
- `repo.version()`: refs'i, geçmişi ya da index'i değiştiren her işlemden sonra artan sayaç; geçmiş görünümünde bağımlılık
  olarak kullan.

Sinyaller son `refresh()`'i yansıtır. Bir şeyleri değiştiren her `Repo` metodu onu çağırır; klasörü başka bir şey
düzenlediyse (dosya kaydı, dış araç) `await repo.refresh()`'i kendin çağır. `refresh()` klasörü gezer ve `.gitignore`'u uygular.

**Metotlar**, gruplanmış:

- Hazırlama: `add(paths)` (`"."` her şeyi hazırlar, silinenler dahil), `remove`, `unstage`, `discard` (yıkıcı: izlenmeyen
  dosyaları siler), kısmi hazırlama için `stageHunks` / `unstageHunks(path, pick)`, `readAt(path, "index" | "work" | rev)`.
- Commit'ler: `commit({ message, amend?, allowEmpty?, author? })` yeni kimliği döndürür; `log({ ref?, limit?, path?, all? })`,
  `decorations()`, `blame(path)`, `changedFiles(a, b)`.
- Dallar ve etiketler: `branches()` (upstream'e göre `ahead` / `behind` ile), `createBranch`, `deleteBranch`,
  `renameBranch`, `checkout(ref, { create?, force? })`, `reset(ref, "soft" | "mixed" | "hard")`, `tags()`, `createTag`, `deleteTag`.
- İşleri birleştirme: `merge(ref)`, `rebase(onto)`, `cherryPick(rev)`; bunlar `kind: "conflicts"` döndürünce
  `markResolved(path)` ya da `resolveWith(path, "ours" | "theirs")`, sonra `continue()`, ya da `abort()`.
- Stash: `stash`, `stashList`, `stashApply`, `stashPop`, `stashDrop`.
- Yapılandırma ve uzaklar: `getConfig` / `setConfig`, `remotes()`, `addRemote`, `removeRemote`, `setRemoteUrl`, `setUpstream`.
- Düşük seviye: `objects`, `refs`, `resolve(rev)`, `flatTree(oid)`, `writeObject`, `fs`, `dir`, `gitdir`.

Yerel işi ezecek işlemler `"dirty"` kodlu `GitError` fırlatır; çözülmemiş çakışmalı commit `"conflict"` fırlatır.

## Örnek

```ts
import { openRepo, GitError } from "march/git";

const repo = await openRepo(fs, { author: { name: "Ada", email: "ada@example.com" } });

// A tiny source-control panel in March JSX: it updates itself
function Changes() {
  return (
    <div>
      <p>On {repo.branch() ?? "(detached)"}</p>
      <For each={repo.changes}>{(c) => <div>{c().path} {c().staged ?? c().unstaged}</div>}</For>
      <button on:click={commit}>Commit</button>
    </div>
  );
}

async function commit() {
  try {
    await repo.add(".");
    await repo.commit({ message: "Update" });
  } catch (e) {
    if (e instanceof GitError && e.code === "nothing") toast("Nothing to commit");
    else throw e;
  }
}
```

## Sık yapılan hatalar

- `repo.changes`'i çağırmadan okumak: bir erişimcidir (accessor), dizi için `repo.changes()` gerekir.
- Dosyaları düzenleyip sinyallerin kendiliğinden güncellenmesini beklemek: `refresh()` çağır.
- Yazarsız commit'lemek: `"invalid"`; `author` ver ya da `user.name` / `user.email` ayarla.
- "Temizle" düğmesinde onaysız `discard` çağırmak: geri alınamaz.
