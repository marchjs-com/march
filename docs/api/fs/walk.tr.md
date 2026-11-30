`walk`, bir klasörün altındaki her dosya ve klasörü sırayla gezer ve her yolu size verir. Bir `async` üreteçtir
(generator); `for await` ile kullanılır ve `break` ile erken durdurulabilir. Projedeki "her şeye" dokunan işlerin çoğu
(arama, dizinleme, zip'leme, kopyalama, dosya ağacı çıkarma) bir `walk` döngüsüdür.

## Ne zaman kullanılır

- Bir klasörün altındaki her yolu kararlı bir sırayla gezmek: **walk**.
- Tek bir klasörün doğrudan çocuklarını listelemek: `fs.readdir(dir)` (özyineleme yok).
- Klasörü başka dosya sistemine kopyalamak ya da zip'lemek: `copy` ve `toZip` içeride zaten `walk` kullanır.
- `node_modules`'i ya da `.gitignore`'un listelediklerini atlamak: `ignore` verin (bkz. `gitignore`).

## Nasıl çalışır

`walk` bir klasörü okur, girdilerini sıralar (önce klasörler, sonra dosyalar; her grupta ada göre) ve gezer. Her girdi
için önce `ignore(path, isDir)` sorulur: `true` dönerse girdi atlanır, klasörse **içine girilmez**. Aksi halde girdi
verilir ve klasörse hemen ardından içi gezilir (derinlik öncelikli). Yani klasör çocuklarından önce gelir ve bir
klasörün tüm alt ağacı sonraki kardeşinden önce biter.

Yollar mutlaktır ve normalize edilmiştir (`"/src/app.tsx"`); alt klasörden başlasanız da öyle. Başlangıç klasörü
`dir`'in kendisi verilmez. Okuma tembeldir, her seferinde tek klasör okunur; dev bir ağaç hemen sonuç üretmeye başlar
ve az bellek tutar. Her öğe `{ path, type }`'tır; `type` `"file"`, `"dir"` ya da `"symlink"`'tir. `dir` yoksa ilk
yinelemede `FsError` `ENOENT` fırlar.

## Parametreler

- `fs` — okunacak `FileSystem`.
- `dir` — başlangıç klasörü. Varsayılan `"/"`.
- `options.ignore` — `(path, isDir) => boolean`; `true` dönen yol (klasörse altındakilerle birlikte) atlanır.
- `options.files` — `true` ise klasörler sonuçtan çıkar (yine de içlerine girilir); yalnızca dosya ve symlink gelir.

## Örnek

```ts
import { idbFs, walk, readText, gitignore } from "march/fs";

const fs = idbFs("my-project");
const skip = gitignore(await readText(fs, "/.gitignore").catch(() => "node_modules\n"));

// Find every TypeScript file that mentions "TODO".
const hits: string[] = [];
for await (const entry of walk(fs, "/", { ignore: skip, files: true })) {
  if (!entry.path.endsWith(".ts")) continue;
  if ((await readText(fs, entry.path)).includes("TODO")) hits.push(entry.path);
  if (hits.length >= 50) break; // stop early: the walk ends here
}
```

## Sık yapılan hatalar

- `ignore` vermemek: `node_modules` ve `.git` de öteki klasörler gibi gezilir.
- `walk(...)`'u `for await` olmadan çağırmak; üreteç döner, siz yinelemeden hiçbir şey çalışmaz.
- Gezerken ağacı değiştirmek (henüz girilmemiş bir klasörü silmek, okunurken `ENOENT` fırlatır).
