`decodeTree`, bir git tree nesnesinin baytlarını okur ve girdilerini döndürür: o commit'te o klasördeki her dosya ve alt
klasörün adı, kipi ve nesne kimliği. Bir deponun içeriğinde klasör klasör yürümenin düşük seviyeli yoludur.

## Ne zaman kullanılır

- Bir commit'in tek bir klasörünü elle okumak; örneğin tıklama başına bir seviye açan tembel bir dosya ağacında:
  `(await repo.objects.read(treeOid)).data` üzerinde **decodeTree**.
- Bütün projeyi `yol → { oid, mode }` düz haritası olarak almak: `repo.flatTree(commitOrTreeOid)`.
- Eski bir sürümü sıradan dosya sistemi çağrılarıyla gezmek: `treeFs(repo, rev)`.
- Tree üretmek: **encodeTree**.

## Nasıl çalışır

Tree, `"<kip> <ad>\0"` kayıtlarının ardından 20 ham kimlik baytı gelen bir dizidir. Fonksiyon bunları sırayla okur,
kimliği 40 karakterlik onaltılığa çevirir ve girdileri saklandığı sırayla döndürür (git sırası: adlar bayt olarak,
klasörler sonlarında `/` varmış gibi). Özyineleme yapmaz: kipi `"40000"` olan girdi alt klasördür ve onun tree'sini ayrı
bir `repo.objects.read(entry.oid)` ile okursun. Eşzamanlıdır ve veriyi doğrulamaz: yalnızca bir tree nesnesinin
baytlarını ver.

## Parametreler

- `b: Uint8Array`: `tree <boyut>\0` başlığı olmadan bir tree nesnesinin içeriği (`objects.read(oid).data` ne verirse).

## Dönüş değeri

`TreeEntry[]`: her çocuk için `{ mode, name, oid }`. `mode`, saklandığı gibi sekizlik string'dir: `"100644"` dosya,
`"100755"` çalıştırılabilir, `"120000"` sembolik bağ, `"160000"` alt modül, `"40000"` klasör.

## Örnek

```ts
import { decodeTree, decodeCommit } from "march/git";

// List the top level of the latest commit
const head = await repo.headOid();
if (head) {
  const commit = decodeCommit((await repo.objects.read(head)).data);
  const root = decodeTree((await repo.objects.read(commit.tree)).data);
  for (const e of root) {
    console.log(e.mode === "40000" ? "dir " : "file", e.name, e.oid.slice(0, 7));
  }
}
```

## Sık yapılan hatalar

- Bir commit'in baytlarını ya da hâlâ `tree 123\0` başlığı olan baytları vermek. Nesnenin `data`'sını kullan.
- `mode`'u `0o40000` sayısıyla karşılaştırmak. Kip bir string'dir.
- İç içe içerik döndürdüğünü sanmak. Yalnızca tek seviye döner.
