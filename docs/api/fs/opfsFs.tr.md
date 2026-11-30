`opfsFs(dir?)`, origin private file system'i (OPFS) açar: tarayıcının sitenize verdiği hızlı ve özel bir depolama
alanıdır; sonucu bir `FileSystem` olarak döndürür. Kullanıcının seçtiği bir klasörün aksine izin penceresi ve tıklama
gerektirmez; kullanıcı onu dosya yöneticisinde göremez.

## Ne zaman kullanılır

- Büyük ya da çok sayıda dosyanın proje deposu olarak; hızın `idbFs`'in bellek modelinden daha önemli olduğu yerlerde.
- Birden çok bağımsız projede: bir alt klasör adı verin, `opfsFs("projects/blog")`.
- Kullanıcının dosyaları diskinde görmesi gerekiyorsa (`localFs(await pickFolder())` kullanın) ya da OPFS olmayan
  tarayıcılarda kullanmayın.

## Nasıl çalışır

Kökü almak için `navigator.storage.getDirectory()` çağırır, `dir` parçalarında sırayla gezer, eksik klasörleri
oluşturur ve sonucu `kind: "opfs"` ile `localFs` içine sarar. Bu yüzden tüm davranış (hatalar, izleme, etag'ler,
dışarıdaki değişiklikler için yoklama) `localFs`'inkiyle aynıdır; fark tutamacın nereden geldiğidir. Veri, kullanıcı
site verisini temizleyene ya da tarayıcı depolama baskısında silene kadar bu origin için tarayıcıda kalır; riski
azaltmak istiyorsanız `navigator.storage.persist()` isteyin.

API yoksa söz, "this browser has no origin private file system" mesajıyla `FsError` `EACCES` olarak reddedilir. Dönen
nesnede ayrıca klasör tutamacı olan `handle` vardır.

## Parametreler

- `dir` — OPFS kökü içinde bir yol, örneğin `"projects/blog"`. Varsayılan `""` (kök). Eksik klasörler oluşturulur.

`Promise<FileSystem & { handle: DirHandle }>` döner.

## Örnek

```ts
import { opfsFs, readTextOr, writeText } from "march/fs";

// one OPFS folder per project
const fs = await opfsFs("projects/blog");

if ((await readTextOr(fs, "/index.md")) === "") await writeText(fs, "/index.md", "# My blog");

const stop = fs.watch!("/", (changes) => console.log(changes));
// ... later
stop();
```

## Sık yapılan hatalar

- `await` yazmayı unutmak: `memoryFs` ya da `idbFs`'in aksine fonksiyonun kendisi asenkrondur.
- Dosyaların diskte kullanıcının açabileceği bir yerde görünmesini beklemek: OPFS kullanıcıdan gizlidir.
- OPFS olmayan tarayıcılarda reddi ele almamak; `idbFs`'e düşün.
