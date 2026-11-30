`rememberFolder`, kullanıcının diskinden seçtiği bir klasörü saklar; böylece uygulamanız bir sonraki ziyarette klasörü
yeniden seçtirmeden açabilir. Tarayıcı, sayfanın gerçek bir klasöre yazmasına yalnızca `pickFolder()` (File System
Access seçicisi) ile alınan bir tutamaç (handle) üzerinden izin verir. Tutamaç saklanmazsa sayfa yenilenince kaybolur;
`rememberFolder` onu seçtiğiniz bir anahtarla IndexedDB'ye yazar, `recallFolder` geri okur.

## Ne zaman kullanılır

- Kullanıcının bilgisayarındaki bir klasörde çalışan ve yenilemeden sonra aynı klasörü açması gereken editör, not
  uygulaması ya da IDE: `pickFolder()` sonrası **rememberFolder**, açılışta **recallFolder**.
- Klasörü unutturmak için ("Klasörü kapat", "Çıkış"): `rememberFolder(key, null)`.
- Tarayıcının içinde tutulan bir proje (diskte klasör yok) buna ihtiyaç duymaz: `idbFs(name)` ya da `opfsFs()` kullanın.

## Nasıl çalışır

Tutamaç IndexedDB'de saklanabilir ve ziyaretler arasında geçerli kalır, ama **izin** kalmaz: yenilemeden sonra
tutamaç vardır, izin ise genellikle yine `"prompt"` durumundadır. Bu yüzden tam akış şöyledir: tutamacı geri çağırın,
`folderPermission(handle)` ile bakın, `"prompt"` ise kendi düğmenizi gösterin ("my-project'i yeniden aç") ve o
tıklamada `folderPermission(handle, "readwrite", true)` çağırın. Tarayıcılar izin penceresini yalnızca kullanıcı
etkileşiminden sonra gösterir.

Depo tek bir IndexedDB veritabanıdır (`march-fs:handles`); her anahtar bir kayıttır. Aynı anahtarla tekrar çağırmak
eski tutamacın yerine yenisini yazar.

## Parametreler

- `key` — sizin seçtiğiniz ad, örneğin `"last-project"` ya da `` `project:${id}` ``.
- `handle` — `pickFolder()`'ın döndürdüğü `DirHandle`; kaydı silmek için `null`.

Kayıt yazılınca çözülen bir promise döndürür. Tarayıcıda IndexedDB yoksa hiçbir şey yapmaz ve `recallFolder` `null`
döndürür.

## Örnek

```ts
import { pickFolder, rememberFolder, recallFolder, folderPermission, localFs } from "march/fs";

// Called from a click on "Open folder".
export async function openFolder() {
  const handle = await pickFolder({ id: "projects" });
  await rememberFolder("last-project", handle); // survives a reload
  return localFs(handle);
}

// Called when the app starts.
export async function reopenLast() {
  const handle = await recallFolder("last-project");
  if (!handle) return null;
  // Without a user gesture the state can only be read; request access from a click ("Reopen" button) instead.
  if ((await folderPermission(handle)) !== "granted") return { handle, needsClick: true };
  return localFs(handle);
}
```

## Sık yapılan hatalar

- Yenilemeden sonra klasörün sessizce açılacağını sanmak. Tutamaç gelir, izin gelmez: bir tıklamadan
  `folderPermission(handle, "readwrite", true)` ile isteyin.
- `pickFolder()`'ın tutamacı yerine başka bir şey saklamak (yol metni işe yaramaz: tarayıcılar yol vermez).
- Kullanıcı projeyi kapatınca kaydı silmemek; sonraki ziyarette bırakılmış klasör önerilir.
