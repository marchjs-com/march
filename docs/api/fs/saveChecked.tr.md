`saveChecked`, bir dosyayı yalnızca siz okuduktan sonra başkası değiştirmediyse yazar. Editörler dosyayı okur, kullanıcı
dakikalarca çalışır, sonra kaydeder. Bu arada başka bir sekme, `git checkout` ya da masaüstündeki bir editör dosyayı
değiştirdiyse düz `writeFile` o değişikliği sessizce ezer. `saveChecked` bunu fark eder ve karşı tarafın sürümünü
size geri verir; ne yapılacağını siz sorarsınız.

## Ne zaman kullanılır

- Editör tamponunu, ayar dosyasını ya da başka bir şeyin de yazabileceği herhangi bir dosyayı kaydederken:
  **saveChecked**.
- Tamamen size ait bir dosya (üretilmiş çıktı, önbellek): `writeText` ya da `fs.writeFile`; çakışacak kimse yok.

## Nasıl çalışır

Her dosyanın bir *etag*'i vardır: içerik değiştikçe değişen bir metin (sağlayıcının kendi etag'i ya da değişme zamanı
ve boyuttan üretilen; `etag(stat)` hesaplar). Dosyayı okurken etag'ini de tutun (`etag(await fs.stat(path))`).
Kaydederken o etag'i verin. `saveChecked` dosyanın şimdiki durumuna bakar ve karşılaştırır:

- Eşitse yazar ve **yeni** etag ile `{ ok: true, etag }` döndürür. Sonraki kayıt için onu saklayın.
- Farklıysa hiçbir şey yazmaz ve `{ ok: false, theirs, etag }` döndürür. `theirs` dosyanın şimdiki baytlarıdır
  (dosya silinmişse `null`), `etag` şimdiki etag'dir.

Kontrol ile yazma arasında çok kısa bir aralık vardır (atomik bir karşılaştır-ve-yaz değildir); insan hızındaki
kayıtlar için yeterlidir, programlar arası kilit için değil.

## Parametreler

- `fs` — herhangi bir `FileSystem`.
- `path` — dosyanın mutlak yolu.
- `data` — yeni içerik; bayt ya da metin (UTF-8).
- `etag` — dosyayı okurken aldığınız etag. `undefined` "bu dosya henüz var olmamalı" demektir: dosya şimdi varsa
  çakışma sayılır. Yeni dosyayı güvenle oluşturmanın yolu budur.

## Örnek

```ts
import { idbFs, saveChecked, etag } from "march/fs";

const fs = idbFs("notes");
let base = etag(await fs.stat("/todo.md")); // remember the version we opened

export async function save(next: string) {
  const r = await saveChecked(fs, "/todo.md", next, base);
  if (r.ok) { base = r.etag; return "saved"; }
  // Someone changed the file: show both versions and let the person choose.
  if (r.theirs === null) return "deleted elsewhere";
  const theirs = new TextDecoder().decode(r.theirs);
  return { mine: next, theirs, keepTheirs: () => { base = r.etag; } };
}
```

## Sık yapılan hatalar

- Başarılı kayıttan sonra dönen `r.etag` yerine eski etag'i vermek: sonraki kayıt kendinizle çakışır.
- Dosya varken `undefined` vermek (çakışır); "umurumda değil" demek istiyorsanız `writeText` kullanın.
- `ok: false`'u fırlatılacak bir hata saymak. Bu normal bir cevaptır: birleştirin, birini seçin ya da karşılaştırın.
