`zipFs`, bir zip dosyasını dosya sistemi olarak açar. Zip'in baytlarını (indirilen, sürüklenen ya da `fetch` ile alınan
arşiv) verirsiniz; bellekte yaşayan normal bir `FileSystem` alırsınız: `readdir` yapabilir, `readText` ile okuyabilir,
`walk` ile gezebilir ve değiştirebilirsiniz. Uygulamanızın sunucusuz "zip aç" ya da proje arşivi içe aktarma
yapmasının yoludur.

## Ne zaman kullanılır

- Kullanıcı bir `.zip` bırakıyor ya da proje arşivi indiriyorsunuz: baytlarına **zipFs**, sonra klasör gibi okuyun.
- Dosyaları yeniden zip'e çevirmek: `toZip`.
- Arşivdeki dosyaları kalıcı bir projeye koymak: `copy(zip, "/", idbFs("project"), "/")`.
- Zip'ten yalnızca tek dosya lazım olsa da **zipFs** (önce tüm zip belleğe okunur).

## Nasıl çalışır

`zipFs` zip'in merkezi dizinini okur ve her girdiyi belleğe açar. Sıkıştırmasız saklanan girdiler ile deflate ile
sıkıştırılmış girdiler (olağan tür) desteklenir; açma işini tarayıcının `DecompressionStream`'i yapar. Başka bir
sıkıştırma yöntemi dosya adını belirten bir `FsError` (`EACCES`) fırlatır; zip olmayan baytlar `ENOENT` ("not a zip
file") fırlatır. `/` ile biten girdiler boş klasör olur; dosyalar için üst klasörler oluşturulur.

Sonuç yazılabilir ama özgün baytlara hiçbir şey geri yazılmaz: bellekte bir kopyadır (`kind` `"zip"`, `caps` kalıcı
değil der). Değişiklikler her sağlayıcıdaki gibi izlenebilir. Kaydetmek için yeniden `toZip` çağırın.

## Parametreler

- `data` — zip, `Uint8Array` ya da `ArrayBuffer` olarak.
- `options.strip` — `true` iken ve arşivde her şeyi tutan tek bir üst klasör varsa (GitHub'ın "Download ZIP"i gibi,
  `repo-main/…`) o klasör kaldırılır; `/repo-main/src/a.ts` `/src/a.ts` olur. Birden çok üst düzey girdi varsa hiçbir
  şey kaldırılmaz. Varsayılan `false`.

`Promise<FileSystem>` döndürür.

## Örnek

```ts
import { zipFs, walk, readText, copy, idbFs } from "march/fs";

// <input type="file" accept=".zip"> change handler
export async function importZip(file: File) {
  const zip = await zipFs(new Uint8Array(await file.arrayBuffer()), { strip: true });
  console.log(await readText(zip, "/package.json"));
  for await (const e of walk(zip, "/", { files: true })) console.log(e.path);
  // Keep it in this browser.
  return copy(zip, "/", idbFs("imported"), "/"); // number of files copied
}
```

## Sık yapılan hatalar

- Değişikliklerin kalıcı olmasını beklemek: dosyaları bir yere `copy` edin ya da `toZip` ile yeni zip yazın.
- GitHub arşivinde `strip` kullanmayıp `/repo-main/package.json` yerine `/package.json` aramak.
- Çok büyük arşivleri açmak: her şey bellekte tutulur.
