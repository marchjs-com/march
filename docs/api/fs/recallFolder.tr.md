`recallFolder(key)`, daha önce `rememberFolder(key, handle)` ile saklanmış klasör tutamacını döndürür; hiçbir şey
saklı değilse `null` döner. İkisi birlikte, bir editörün kullanıcının üzerinde çalıştığı klasörü yeniden seçtirmeden
açmasını sağlar.

## Ne zaman kullanılır

- Uygulama açılışında: `recallFolder("last-project")` `null` değilse "Son projeyi yeniden aç" önermek için.
- Son klasörler listesinde: her birini kendi anahtarıyla saklayın.
- Ardından her zaman `folderPermission` çağırın: tutamaç hatırlanır, onu kullanma izni hatırlanmaz.

## Nasıl çalışır

Tutamaçlar metne çevrilemez ama tarayıcı onları yapılandırılmış kopya yoluyla IndexedDB'de saklayabilir. March onları
`march-fs:handles` adlı bir veritabanında tutar (tek depo, `key` → tutamaç). `recallFolder` o anahtarı okur ve tutamacı
döndürür; anahtar yoksa ya da tarayıcıda IndexedDB yoksa `null` döner. Tutamaç yalnızca bir göndermedir: klasör o
günden beri taşınmış ya da silinmiş olabilir; bu durumda sonraki okumalar `ENOENT` ile reddedilir. Veri origin ve tarayıcı
profili başınadır ve kullanıcı site verisini temizleyince kaybolur. Bir klasörü unutmak için `rememberFolder(key,
null)` çağırın.

## Parametreler

- `key` — `rememberFolder` ile kullandığınız ad.

`Promise<DirHandle | null>` döner.

## Örnek

```ts
import { pickFolder, rememberFolder, recallFolder, folderPermission, localFs } from "march/fs";

// when the user opens a folder: keep it for next time
export async function openNew() {
  const handle = await pickFolder({ id: "ide" });
  await rememberFolder("last-project", handle);
  return localFs(handle);
}

// on the next visit
export async function reopenLast() {
  const handle = await recallFolder("last-project");
  if (!handle) return null;                                            // nothing remembered
  if ((await folderPermission(handle, "readwrite", true)) !== "granted") return null; // call from a click
  return localFs(handle);
}
```

## Sık yapılan hatalar

- Tutamacı `folderPermission` olmadan kullanmak: okuma ve yazmalar `EACCES` ile reddedilebilir.
- Anahtarın bir yol ya da klasör adı tuttuğunu sanmak: canlı tutamacı tutar.
- Kullanıcı projeyi kapatınca `rememberFolder(key, null)` çağırmayı unutmak; bir sonraki sefer eski kayıt önerilir.
