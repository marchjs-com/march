`fetchRemote`, uzak deponun sende olmayan içeriğini indirir ve uzak izleme dallarını (`origin/main` …) ile etiketleri
günceller. `git fetch`'tir. Kendi dallarına ya da dosyalarına asla dokunmaz: `pull`'dan farkı budur ve bu yüzden
"3 commit geride" göstermek için bir zamanlayıcıyla bile çalıştırmak her zaman güvenlidir.

## Ne zaman kullanılır

- Uzaktakini yenileyip sonra ne yapacağına karar vermek: **fetchRemote**, ardından ahead / behind için `repo.branches()`.
- Çek ve birleştir tek adımda: `pull`.
- Boş bir klasöre ilk kopya: `clone`; bunu senin için çağırır.
- Yalnızca ref'lere bakmak: `listRemote` (nesne indirmez).

## Nasıl çalışır

1. Uzak URL'yi deponun yapılandırmasındaki `remote.<name>.url`'den okur ya da `o.url`'yi kullanır, sonra `listRemote`
   çağırır.
2. Uzak sunucunun commit'lerine sahip olmadığın dallarını (ve `tags: false` değilse etiketlerini) toplar, sunucudan tam
   olarak bunları ister ve hangi commit'lere zaten sahip olduğunu söyler; böylece yalnızca yeni nesneler gelir (tek bir
   pack olarak, nesne deposuna yazılır ve dizinlenir). `depth`, o kadar commit'lik sığ bir geçmiş ister ve bunu destekleyen
   sunucu gerektirir; yoksa `"invalid"` kodlu `GitError` gelir.
3. `refs/remotes/<remote>/<branch>`'ı her uzak dala yöneltir, eksik etiketleri oluşturur ve `prune` ile sunucuda artık
   olmayan uzak izleme dallarını siler. `refs/remotes/<remote>/HEAD`'i uzak sunucunun varsayılan dalına ayarlar.
4. Canlı sinyaller güncellensin diye `repo.refresh()` çağırır.

İlerleme `onProgress`'e gider (aşamalar `connecting`, `receiving`, `indexing`, `done`; sunucu bildirirse sayılarla).

## Parametreler

`repo: Repo` ve `o`:

- `remote?: string`: uzak adı, varsayılan `"origin"`.
- `url?: string`: yapılandırılmış URL yerine buradan çek.
- `depth?: number`: geçmişi bu kadar commit'le sınırla.
- `tags?: boolean`: etiketleri çek; varsayılan true. `prune?: boolean`: kaybolan uzak izleme dallarını sil.
- `auth`, `corsProxy`, `http`, `onProgress`, `onMessage`, `signal`: `clone`'daki gibi.

## Dönüş değeri

`Promise<FetchResult>`: `{ updated, objects, head?, defaultBranch? }`. `updated` değişen ref'leri `{ ref, old?, oid }`
olarak listeler, `objects` gelen nesne sayısıdır, `head` uzak HEAD'in commit'i, `defaultBranch` kısa adıdır. Uzak yoksa
`"notfound"` kodlu `GitError` fırlatır; olağan `"auth"` ve `"network"` da gelebilir.

## Örnek

```ts
import { fetchRemote, GITHUB_PROXY, vaultAuth } from "march/git";

const result = await fetchRemote(repo, {
  corsProxy: GITHUB_PROXY,
  auth: vaultAuth(vault),
  prune: true,
  onProgress: (p) => setStatus(p.phase),
});
console.log(`${result.updated.length} refs updated, ${result.objects} objects`);

const main = (await repo.branches()).find((b) => b.current);
console.log("behind:", main?.behind ?? 0);
```

## Sık yapılan hatalar

- Dosyalarının değişmesini beklemek. Fetch yalnızca `refs/remotes/*`'ı taşır; `pull` ya da `repo.merge("origin/main")` kullan.
- Sonradan tam geçmiş isteyeceğin bir depoda `depth` kullanmak: sığ klon olarak saklanır (`.git/shallow`).
- Büyük depolarda ilerleme geri çağrısını görmezden gelmek: arayüz donmuş görünür.
