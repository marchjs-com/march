`pickFolder(options?)`, tarayıcının kendi "klasör seç" penceresini açar ve kullanıcının seçtiği klasörü `DirHandle`
olarak döndürür. Klasörü okumak ve yazmak için tutamacı `localFs` içine sarın. Bir web sayfasından gerçek dosyalarla
çalışmanın giriş noktasıdır.

## Ne zaman kullanılır

- Bir editör ya da IDE'de "Klasör aç" eyleminde.
- Kullanıcının dışa aktarmanın nereye gideceğini seçmesi için.
- Tarayıcıda yaşayan dosyalar (`idbFs`, `opfsFs`) için ve tek dosya için değil (onun için `<input type="file">`).

## Nasıl çalışır

`"read"` istemediyseniz tarayıcının `showDirectoryPicker` fonksiyonunu `mode: "readwrite"` ile çağırır. Tarayıcı bir
**kullanıcı hareketi** ister; bu yüzden onu bir zamanlayıcıdan ya da uzun bir `await` sonrasından değil, doğrudan tıklama
veya tuş işleyicisinden çağırın. Klasörü kullanıcı seçer ve erişimi onaylar; hassas yerleri (ev klasörü, sistem
klasörleri) tarayıcı reddeder. Kullanıcı vazgeçerse söz, adı `AbortError` olan bir `DOMException` ile reddedilir:
yakalayıp bir şey yapmayın. Tarayıcıda API yoksa `FsError` `EACCES` ile reddedilir; önce `canPickFolder()` ile bakın.

Tutamaç `rememberFolder` ile saklanabilir; böylece kullanıcı sonraki ziyarette yeniden seçmek zorunda kalmaz (tarayıcı
yalnızca izin sorar, bkz. `folderPermission`).

## Parametreler

- `options.id` — seçicinin son açıldığı yeri `id` başına hatırlatan metin (harf, rakam, `_`, `-`; en fazla 32 karakter).
- `options.mode` — düzenlemek için `"readwrite"` (varsayılan), salt okunur klasör için `"read"`.
- `options.startIn` — pencerenin başlayacağı yer: bir `DirHandle` ya da `"documents"`, `"desktop"`, `"downloads"` gibi
  tanınmış bir ad.

`Promise<DirHandle>` döner.

## Örnek

```tsx
import { pickFolder, localFs, canPickFolder, rememberFolder, readText } from "march/fs";
import { Button } from "march/ui";

function OpenFolder() {
  let $name = "";
  const open = async () => {
    try {
      const handle = await pickFolder({ id: "my-ide", startIn: "documents" });
      await rememberFolder("last", handle);
      const fs = localFs(handle);
      $name = handle.name;
      console.log(await readText(fs, "/package.json"));
    } catch (e) {
      if ((e as Error).name !== "AbortError") throw e; // cancel is not an error
    }
  };
  return (
    <div>
      <Button disabled={!canPickFolder()} on:click={open}>Open folder</Button>
      <p>{$name}</p>
    </div>
  );
}
```

## Sık yapılan hatalar

- Tıklama olmadan çağırmak: tarayıcı kullanıcı etkinliği olmadığı için reddeder.
- Vazgeçmeyi hata olarak göstermek.
- Hassas sistem dosyalarının bulunduğu klasörü seçmek: tarayıcı reddedebilir.
