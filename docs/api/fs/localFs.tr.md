`localFs(handle, options?)`, tarayıcının File System Access API'sindeki bir klasör tutamacını `FileSystem` yapar.
`pickFolder()` ile alınan tutamaçla kullanıcının bilgisayarındaki gerçek bir klasördür: uygulamanız, kullanıcının
editörünün, Git'in ve derleme araçlarının da gördüğü dosyaları okur ve yazar.

## Ne zaman kullanılır

- Bir IDE ya da editörde "Klasör aç": `localFs(await pickFolder())`, sonra her zamanki gibi `walk`, `readText`,
  `writeText`.
- Hatırlanan bir klasörü yeniden açmak: `rememberFolder` / `recallFolder` ile `folderPermission`.
- Origin private file system'den elinizde zaten bir tutamaç varsa: `opfsFs()` onu sizin yerinize sarar.
- Hiçbir izin gerektirmeden çalışması gereken veri için değil: `idbFs` kullanın.

## Nasıl çalışır

Her işlem normalize edilmiş yol için tutamaçta gezer (`getDirectoryHandle`, `getFileHandle`, `createWritable`).
Başka bir değer vermezseniz `kind` `"local"` olur. Tarayıcı hataları çevrilir: bulunamadı `FsError` `ENOENT` olur,
`NotAllowedError` `EACCES` olur; `stat` eksik yol için `null` döner. Dosyanın etag değeri değişiklik zamanı ve
boyutundan gelir.

**İzleme.** Diski başka programlar değiştirir; bu yüzden `watch(path, cb)` o değişiklikleri bulur: varsa tarayıcının
`FileSystemObserver` özelliğiyle, yoksa sayfa görünürken ağacı her `poll` ms'de (varsayılan `2000`) yoklayarak. Bu nesne
üzerinden yapılan değişiklikler bir kez normal değişiklik olarak bildirilir, sonra `external` diye bir daha
bildirilmez; diskte bulunan değişiklikler `external: true` işaretlenir (editör `saveChecked` ile üzerine yazmadan önce
uyarabilir). `pollIgnore`, yoklamanın atlayacağı klasörler için bir `IgnoreFn`dir; varsayılan olarak `node_modules`,
`.git/objects` ve `.git/logs` atlanır, çünkü onları taramak yavaştır (kendi `pollIgnore` değerinizi verirseniz bu
varsayılanın yerine geçer).

Dönen nesnede ayrıca verdiğiniz kök klasör tutamacı olan `handle` bulunur.

## Parametreler

- `root` — bir `DirHandle` (`FileSystemDirectoryHandle`).
- `options.kind` — `kind` metni. Varsayılan `"local"`.
- `options.poll` — yoklama aralığı, ms. Varsayılan `2000`.
- `options.pollIgnore` — yoklama taramasının atlayacağı yollar.

## Örnek

```ts
import { localFs, pickFolder, rememberFolder, walk, readText, gitignore, readTextOr } from "march/fs";

// must run from a click: the browser shows its own folder picker
async function openProject(): Promise<void> {
  const handle = await pickFolder({ id: "my-ide" });
  await rememberFolder("last-project", handle);
  const fs = localFs(handle);

  const ignore = gitignore(await readTextOr(fs, "/.gitignore"));
  for await (const f of walk(fs, "/", { ignore })) console.log(f.path);

  fs.watch!("/", (changes) => {
    for (const c of changes) if (c.external) console.log("edited outside the app:", c.path);
  });
}
```

## Sık yapılan hatalar

- Kullanıcı erişim vermeden dosya sistemini kurmak: okumalar `EACCES` ile reddedilir.
- Dışarıdaki değişikliklerin anında algılanmasını beklemek: yoklama varsayılan olarak 2 saniyede bir yapılır ve gizli
  sekmede durur.
- File System Access desteği olmayan tarayıcılarda (Firefox, Safari) kullanmak; önce `canPickFolder()` ile bakın.
