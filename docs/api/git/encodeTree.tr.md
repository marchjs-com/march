`encodeTree`, bir klasör girdileri listesini git tree nesnesinin baytlarına çevirir. Tree, git'in klasör listesidir: her
girdi için bir kip (mode), bir ad ve işaret ettiği dosyanın (blob) ya da alt klasörün (tree) kimliği. Depo içeriğini
kendin kurarken (bir projeyi içe aktarma, test verisi yazma, çalışma klasörü olmadan commit üreten bir araç) buna
ihtiyaç duyarsın.

## Ne zaman kullanılır

- Tree'yi elle kurmak: `repo.writeObject("tree", encodeTree(entries))`: **encodeTree**.
- Çalışma klasöründekini commit'lemek: `repo.add` ve `repo.commit` kullan; tree'leri senin yerine kurarlar.
- Bir tree'yi geri okumak: **decodeTree**.

## Nasıl çalışır

Her girdi `"<kip> <ad>\0"` ve ardından kimliğin 20 ham baytı olarak yazılır (onaltılık `oid` çevrilir). Yazmadan önce
girdiler git'in sıraladığı gibi sıralanır: ada göre bayt olarak, klasörler adlarının sonunda `/` varmış gibi karşılaştırılır.
Bu sıra önemlidir: git yanlış sıradaki bir tree'yi reddeder ya da farklı özetler; bu yüzden `encodeTree` çıktısı, aynı
klasörün masaüstü git ile commit'lenmesiyle aynı kimliği alır. Girdi dizisi değiştirilmez.

## Parametreler

- `entries: TreeEntry[]`: her çocuk için `{ mode, name, oid }`:
  - `mode`: başında sıfır olmayan string: `"100644"` dosya, `"100755"` çalıştırılabilir, `"120000"` sembolik bağ,
    `"160000"` alt modül, `"40000"` klasör (dikkat: beş hane).
  - `name`: tek bir yol parçası, `/` içermez.
  - `oid`: blob ya da tree'nin 40 karakterlik onaltılık kimliği.

## Dönüş değeri

`Uint8Array`: tree nesnesinin içeriği. `hashObject("tree", bytes)` ile özetle ya da `repo.writeObject` ile sakla.

## Örnek

```ts
import { encodeTree, hashObject } from "march/git";

const blobOid = await repo.writeObject("blob", new TextEncoder().encode("# Hello\n"));

const src = encodeTree([{ mode: "100644", name: "README.md", oid: blobOid }]);
const srcOid = await repo.writeObject("tree", src);

// A root tree holding the folder "src" and the same file
const rootOid = await repo.writeObject("tree", encodeTree([
  { mode: "40000", name: "src", oid: srcOid },
  { mode: "100644", name: "README.md", oid: blobOid },
]));
console.log(await hashObject("tree", encodeTree([])));   // the empty tree's id
```

## Sık yapılan hatalar

- Klasör kipini `"040000"` yazmak. Git'in tree biçimi `"40000"` kullanır; baştaki sıfırla kimlik git'inkiyle eşleşmez.
- `name` alanına `"src/a.ts"` gibi yol koymak. Her klasör için ayrı bir tree kur.
- Nesnesini hiç yazmadığın bir oid'e başvurmak: tree kodlanır ama depo bozuk olur.
