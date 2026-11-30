`treeFs`, bir deponun tek bir sürümünü (bir commit, dal ya da etiket) salt okunur bir dosya sistemi olarak gösterir. Bir
`march/fs` dosya sistemini okuyabilen her şey (dosya ağacı, düzenleyici, diff aracı) bu durumda hiçbir şeyi checkout
etmeden projenin eski bir sürümünü gezebilir; çalışma klasörüne dokunulmaz.

## Ne zaman kullanılır

- "Bu dosyayı abc123 commit'indeki haliyle aç" ya da geçmiş bir ağacı gösteren geçmiş gezgini: **treeFs**.
- İki sürümü dosya sistemi okuyan hazır araçlarla karşılaştırmak: her biri için bir `treeFs` yap.
- Tek bir dosyanın bir sürümdeki metni: `repo.readAt(path, rev)` daha hafiftir.
- Çalışma klasöründe gerçekten geçmişe dönmek: `repo.checkout(rev)`.

## Nasıl çalışır

`rev`'i bir commit'e çözer (`repo.resolve`: tam ya da kısa kimlik, `HEAD`, dal, etiket, `main~2` …; bilinmeyen ad
`"notfound"` kodlu `GitError` fırlatır), commit'in tüm tree'sini bir kez yol haritasına okur ve klasörleri ondan türetir.
Dönen nesne `kind: "git"` olan bir `FileSystem`'dir:

- `readFile(path)`: dosyanın o sürümdeki baytları (nesneyi istenince okur); yol sürümde yoksa `"notfound"` kodlu
  `GitError` (`fsCode: "ENOENT"` ile).
- `stat(path)`: `{ type: "file" | "symlink" | "dir", size, mtimeMs, mode }`; `mtimeMs` commit zamanıdır; olmayan yol için `null`.
- `readdir(path)`: klasörün girdileri `{ name, type }` olarak.
- `writeFile`, `mkdir`, `rm`, `rename`: her zaman `"invalid"` kodlu `GitError` fırlatır ("A revision is read-only",
  `fsCode: "EROFS"`).

Anlık görüntü `treeFs`'i çağırdığın anda alınır; sonraki commit'ler onu değiştirmez. Yollar mutlaktır (`"/src/a.ts"`).

## Parametreler

- `repo: Repo`: depo.
- `rev: string`: `repo.resolve`'un anladığı herhangi bir sürüm.

## Dönüş değeri

`Promise<FileSystem>`: salt okunur, `kind: "git"`.

## Örnek

```ts
import { treeFs } from "march/git";

// Compare a file between the last release tag and the current branch
const old = await treeFs(repo, "v1.0.0");

const before = await old.readFile("/src/app.ts");
const after = await repo.readAt("src/app.ts", "work");
console.log(new TextDecoder().decode(before).length, "→", after?.length);

for (const e of await old.readdir("/")) console.log(e.type, e.name);
```

## Sık yapılan hatalar

- Üzerinden düzenlemeye çalışmak. Bilerek salt okunurdur; çalışma klasörünün `fs`'ine yaz.
- Yeni commit'leri izlemesini beklemek. Depo değişince `treeFs`'i yeniden çağır.
- Tam dışa aktarım için binlerce dosyayı döngüde tek tek okumak: çalışır, ama her okuma bir nesneyi açar.
