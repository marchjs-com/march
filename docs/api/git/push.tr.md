`push`, commit'lerini uzak bir depoya gönderir: uzakta olmayan nesneleri yükler ve uzak dalı senin dalının ucuna taşır.
`git push`'tur. Push'tan sonra uzak izleme dalı (`origin/main`) güncellenir; `repo.branches()` artık önde olmadığını gösterir.

## Ne zaman kullanılır

- "Push" / "Yayınla" düğmesi: **push**. Yeni dal için `setUpstream: true` ver.
- Önce uzaktaki değişiklikleri almak: `pull`. Reddedilmeden sonra olağan sıra.
- Bir dalı push ettikten sonra pull request açmak: `createPullRequest`.

## Nasıl çalışır

1. Dalı (`o.branch` ya da geçerli dal), uzağı (`o.remote`, yoksa dalın yapılandırılmış uzağı, o da yoksa `"origin"`) ve uzak
   dal adını (`o.remoteBranch`, yoksa dalın upstream'i, o da yoksa aynı ad) seçer. Dal yoksa `"state"`, yapılandırılmış
   uzak yoksa `"notfound"` fırlatır.
2. Uzağa elinde ne olduğunu sorar (`git-receive-pack` ile `listRemote`). `force` yoksa, uzak dalda sende olmayan commit'ler
   varsa `"rejected"` kodlu `GitError` ile (data `{ ref }`) reddeder: önce pull yap.
3. Yalnızca uzağın eksik olduğu nesnelerden bir pack kurar ve güncelleme komutlarıyla gönderir. `delete: true` ile bunun
   yerine uzak dalı siler. `tags: ["v1"]` bu etiketleri de gönderir.
4. Sunucunun ref başına raporunu okur; herhangi bir ref reddedildiyse ya da pack açılamadıysa nedenler mesajda
   birleştirilmiş olarak `"rejected"` fırlatır (kancalar (hook) ya da korumalı dallar burada görünür).
5. Başarıda `refs/remotes/<remote>/<branch>`'ı kaydeder ve `setUpstream` ile sonraki `pull` için uzağı hatırlar.

Gönderilecek bir şey yoksa hemen `{ ok: true, refs: [] }` döner.

## Parametreler

`repo: Repo` ve `o`:

- `branch?`, `remote?`, `remoteBranch?`: ne gönderilecek ve nereye, yukarıdaki gibi.
- `force?: boolean`: ayrışmış olsa bile uzak dalın üzerine yaz (başkalarının commit'lerini yok edebilir).
- `setUpstream?: boolean`: bu uzak dalı dalın upstream'i yap.
- `delete?: boolean`: uzak dalı sil. `tags?: string[]`: gönderilecek etiket adları.
- `auth`, `corsProxy`, `http`, `onProgress`, `onMessage`, `signal`: `clone`'daki gibi; aşamalar `connecting`, `sending`, `done`.

## Dönüş değeri

`Promise<PushResult>`: `{ ok, refs: [{ ref, ok, reason? }] }`, güncellenen her ref için bir girdi. Reddedilen push `ok: false`
döndürmez: fırlatır (`"rejected"` kodlu `GitError`, sonuç `data` içinde); yani dönen sonuç başarıdır.

## Örnek

```ts
import { push, GITHUB_PROXY, vaultAuth, GitError } from "march/git";

try {
  await push(repo, { corsProxy: GITHUB_PROXY, auth: vaultAuth(vault, askForToken), setUpstream: true });
  toast("Pushed");
} catch (e) {
  if (e instanceof GitError && e.code === "rejected") toast("The remote has new commits: pull first");
  else throw e;
}
```

## Sık yapılan hatalar

- Reddi aşmak için `force` kullanmak: ezmek istemiyorsan pull edip birleştir.
- Commit'lemeden push etmek: yalnızca commit'ler gider, çalışma klasöründeki değişiklikler değil.
- `result.ok === false` dönmesini beklemek; `"rejected"` hatasını yakala.
