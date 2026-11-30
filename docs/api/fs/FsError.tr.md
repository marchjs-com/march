`FsError`, bir dosya işlemi başarısız olduğunda her `march/fs` sağlayıcısının fırlattığı hatadır. Node tarzı bir `code`
(`ENOENT`, `EEXIST` vb.) ve hatanın ilgili olduğu `path` taşır; böylece kodunuz mesajı ayrıştırmak yerine nedene göre
davranabilir.

## Ne zaman kullanılır

- Başarısız bir okuma ya da yazmayı yakalayıp ne yapılacağına karar vermek için: "dosya yok" göstermek, üzerine
  yazmayı önermek, erişim istemek.
- Kendi sağlayıcınızı yazarken (örneğin sunucu üzerinde bir `FileSystem`): `new FsError("ENOENT", path)` fırlatın ki
  çağıranlar ve `march/git` onu yerleşik sağlayıcılarınki gibi ele alsın.
- Yokluğu varsayılan değerle karşılanacak dosya için `readTextOr`, `ENOENT` durumunu zaten sizin yerinize halleder.

## Nasıl çalışır

`FsError`, `Error` sınıfından türer. `name` değeri `"FsError"`, `code` değeri `FsCode` değerlerinden biri, `path` ise
normalize edilmiş yoldur. Varsayılan mesaj `"<code>: <path>"` biçimindedir (`"ENOENT: /a.txt"`); sağlayıcı kendi
mesajını yapıcının üçüncü argümanı olarak verebilir. Kodlar:

- `ENOENT` — yol yok (olmayan dosyayı okumak, olmayan klasörü listelemek, olmayan yoldan taşımak).
- `EEXIST` — izin verilmeyen yerde hedef zaten var.
- `EISDIR` — dosya beklenen yerde klasör çıktı (klasörü dosya gibi okumak ya da yazmak).
- `ENOTDIR` — klasör beklenen yerde dosya çıktı (dosyayı listelemek, yolun ortasında dosya olması).
- `ENOTEMPTY` — dolu klasörü `{ recursive: true }` olmadan silmek ya da üzerine taşımak.
- `EACCES` — izin yok: tarayıcı seçilen klasöre erişimi reddetti, bir klasörü kendi içine taşıma, ya da gereken
  özelliği olmayan tarayıcı (`pickFolder`, `opfsFs`).
- `EROFS` — dosya sistemi salt okunur.

`stat` eksik yol için hata atmaz (`null` döner), eksik yolda `rm` de sessizdir.

## Örnek

```ts
import { FsError, readText, memoryFs } from "march/fs";

const fs = memoryFs();

async function open(path: string): Promise<string | null> {
  try {
    return await readText(fs, path);
  } catch (e) {
    // only our own error type has a code
    if (!(e instanceof FsError)) throw e;
    if (e.code === "ENOENT") return null;           // not there: fine
    if (e.code === "EISDIR") return "(a folder)";   // the path is a folder
    throw e;                                        // EACCES, EROFS … are real problems
  }
}
await open("/missing.txt"); // null
```

## Sık yapılan hatalar

- `e.message` değerine bakmak: değişebilir; `e.code` kullanın.
- Her hatanın `FsError` olduğunu varsaymak: sağlayıcı tarayıcı hatasıyla da (dolu disk, kota) reddedebilir;
  `code` okumadan önce `instanceof` ile denetleyin.
