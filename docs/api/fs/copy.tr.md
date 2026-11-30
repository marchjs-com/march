`copy(from, src, to, dst, options?)`, bir dosyayı ya da bütün bir klasörü bir dosya sisteminden (veya yerden) ötekine
kopyalar ve kaç dosya kopyaladığını döndürür. İki dosya sistemi farklı sağlayıcılar olabilir; işe yaramasının nedeni
budur: diskten IndexedDB'ye, bir zip'ten belleğe, OPFS'ten seçilmiş bir klasöre.

## Ne zaman kullanılır

- Proje içe aktarmak: `copy(localFs(handle), "/", idbFs("my-project"), "/")`.
- Dışa aktarmak ya da yedeklemek: bir IndexedDB projesini kullanıcının seçtiği klasöre kopyalamak.
- Zip açmak: `zipFs(bytes)` zaten bir `FileSystem`dir; onu gerçek projeye kopyalayın.
- Aynı ağaç içinde taşımak için `fs.rename` kullanılır; `mountFs`, bir taşıma iki bağlama noktasını aşınca `copy`
  fonksiyonunu kendisi kullanır.

## Nasıl çalışır

Önce `src` için `stat` alır. Yol yoksa `FsError` `ENOENT` ile reddedilir. Dosya ise okunur ve `dst` yoluna yazılır (üst
klasörler oluşturulur) ve `1` döner. Klasör ise `dst` oluşturulur, sonra `walk(from, src, options)` altındaki her şeyi
gezer; her klasör oluşturulur, her dosya aynı göreli yola okunup yazılır. Dönen sayı yalnızca dosyaları sayar (boş
klasörler oluşturulur ama sayılmaz). `ignore`, `gitignore`'un döndürdüğü türden bir fonksiyondur ve yolları ya da
klasörleri bütünüyle atlar (`node_modules`, `.git`). Dosyalar sırayla, belleğe bütün olarak alınarak kopyalanır;
değişiklik zamanı ve kip kopyalanmaz, yeni dosyalar kendi zamanını alır. Hedefteki aynı yoldaki dosyaların üzerine
yazılır, hedefte zaten olan fazla dosyalar kalır.

## Parametreler

- `from` — kaynak `FileSystem`.
- `src` — `from` içindeki yol: dosya ya da klasör.
- `to` — hedef `FileSystem` (aynı nesne olabilir).
- `dst` — `to` içindeki yol. Klasör için kopyanın kökü olur.
- `options.ignore` — `(path, isDir) => boolean`; `true` ise atlanır. Yalnızca `src` bir klasörse kullanılır.

`Promise<number>` döner.

## Örnek

```ts
import { copy, gitignore, readTextOr, idbFs, localFs, pickFolder } from "march/fs";

// call from a click: the browser asks the user for the folder
const disk = localFs(await pickFolder());
const project = idbFs("my-project");

// bring the folder in, leaving out what .gitignore lists and the git internals
const ignore = gitignore(await readTextOr(disk, "/.gitignore"));
const n = await copy(disk, "/", project, "/", { ignore: (p, dir) => p === "/.git" || ignore(p, dir) });
console.log(`${n} files imported`);
```

## Sık yapılan hatalar

- Bir klasörü kendi içine kopyalamak (aynı dosya sistemi, `dst` yolu `src` altında): gezinti yeni dosyaları bulmaya
  devam eder.
- Birleştirme raporu ya da ilerleme beklemek: yoktur; sayı yalnızca sonuçtur.
- `pickFolder` kaynağının tüm çalışma boyunca kullanıcı iznine ihtiyaç duyduğunu unutmak.
