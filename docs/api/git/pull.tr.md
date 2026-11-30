`pull`, uzak sunucudaki yeni commit'leri geçerli dalın için çalışmana getirir: önce çeker (fetch), sonra dalın upstream'ini
ona birleştirir (merge) ya da üzerine yeniden uygular (rebase). `git pull`'dur. Sonuç; hızlı ileri sarma (fast-forward),
birleştirme commit'i ya da kullanıcının çözmesi gereken çakışmalarla durma durumlarından hangisi olduğunu söyler.

## Ne zaman kullanılır

- "Pull" ya da "Eşitle" düğmesi: **pull**.
- Yalnızca indirmek, dallarına dokunmamak: `fetchRemote`.
- Elindeki bir dalı birleştirmek: `repo.merge(ref)`.
- Commit'lerini göndermek: `push`.

## Nasıl çalışır

1. Bir dal gerekir: ayrık HEAD'de `"state"` kodlu `GitError` fırlatır ("You are not on a branch").
2. Yapılandırmadan `branch.<name>.remote` (varsayılan `"origin"`) ve `branch.<name>.merge` (varsayılan aynı dal adı)
   okur; bunları `clone` ve `push({ setUpstream: true })` yazar.
3. O uzak için seçeneklerinle `fetchRemote` çağırır (yani `prune`, `depth`, `tags` burada da çalışır).
4. Uzakta böyle bir dal yoksa `"notfound"` fırlatır. Deponun henüz hiç commit'i yoksa dal doğrudan uzağınki olur (hard
   reset) ve sonuç `{ kind: "fast-forward" }`'dır.
5. Aksi halde `repo.merge("<remote>/<branch>")` çalıştırır; `rebase: true` ile `repo.rebase(...)`.

Birleştirme, ezeceği yerel değişikliklerin üzerinden başlamayı reddeder (`GitError` `"dirty"`): kullanıcıdan commit'lemesini
ya da stash'lemesini iste.

## Parametreler

`repo: Repo` ve `o`:

- `rebase?: boolean`: birleştirme commit'i yapmak yerine commit'lerini uzağınkilerin üzerine yeniden uygula. Varsayılan false.
- `fetchRemote`'un aldığı her şey: `auth`, `corsProxy`, `onProgress`, `signal`, `depth`, `tags`, `prune`, …

## Dönüş değeri

`Promise<MergeOutcome>` (boş depo için `{ kind: "fast-forward" }`): `kind` `"up-to-date"`, `"fast-forward"`, `"merged"` ya da
`"conflicts"`'tır; `oid`, oluştuysa yeni head'dir; `kind` `"conflicts"` iken `conflicts` çakışan yolları listeler.
Çakışma durumunda depo işlemin ortasındadır: `repo.operation()`'ı göster, kullanıcı işaretli dosyaları düzenlesin, sonra
`repo.markResolved(path)` ve `repo.continue()`, ya da `repo.abort()`.

## Örnek

```ts
import { pull, GITHUB_PROXY, vaultAuth, GitError } from "march/git";

async function sync() {
  try {
    const r = await pull(repo, { corsProxy: GITHUB_PROXY, auth: vaultAuth(vault) });
    if (r.kind === "conflicts") return openConflictView(r.conflicts ?? []);
    toast(r.kind === "up-to-date" ? "Already up to date" : "Pulled");
  } catch (e) {
    if (e instanceof GitError && e.code === "dirty") toast("Commit or stash your changes first");
    else throw e;
  }
}
```

## Sık yapılan hatalar

- Upstream'i olmayan ve uzaktaki adı farklı bir dalda pull yapmak: `repo.setUpstream` ile ayarla.
- `"conflicts"`'ı hata saymak: birleştirme sürüyor ve kullanıcıyı bekliyor.
- Uzağın da değiştirdiği dosyalarda commit'lenmemiş düzenlemelerle pull yapmak: `"dirty"` alırsın.
