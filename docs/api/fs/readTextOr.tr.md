`readTextOr(fs, path, fallback = "")`, `readText` gibi bir metin dosyasını okur; ancak dosya yoksa `fallback` değerini
döndürür. Seçmeli dosyalar için yapılmıştır: `.gitignore`, bir ayar dosyası, henüz kaydedilmemiş olabilecek bir taslak.

## Ne zaman kullanılır

- Yokluğu normal olan dosya: `.gitignore` dosyası olmayan projede `await readTextOr(fs, "/.gitignore")` sonucu `""`
  olur.
- Kayıtlı ayarları varsayılanla yüklemek: `JSON.parse(await readTextOr(fs, "/settings.json", "{}"))`.
- Dosyanın olmaması gerçekten hataysa `readText` kullanın; sorun gizlenmesin.

## Nasıl çalışır

`readText` çağırır ve yalnızca tek bir durumu yakalar: kodu `ENOENT` olan `FsError` için yedek değeri döndürür. Diğer
tüm hatalar yeniden fırlatılır; yani dosya beklerken klasör çıkması (`EISDIR`), reddedilen izin (`EACCES`) ya da bozuk
bir sağlayıcı yine görünür. Yedek değer olduğu gibi döner; dosya sistemine hiçbir şey yazılmaz.

## Parametreler

- `fs` — herhangi bir `FileSystem`.
- `path` — okunacak mutlak yol.
- `fallback` — dosya yoksa döndürülecek değer. Varsayılan `""`.

`Promise<string>` döner.

## Örnek

```ts
import { idbFs, readTextOr, writeText, gitignore, walk } from "march/fs";

const fs = idbFs("my-project");
await fs.ready;

// the project may have no .gitignore: "" simply ignores nothing
const ignore = gitignore(await readTextOr(fs, "/.gitignore"));
for await (const f of walk(fs, "/", { ignore })) console.log(f.path);

// settings with a default, written back on change
const settings = JSON.parse(await readTextOr(fs, "/settings.json", "{}"));
settings.theme ??= "dark";
await writeText(fs, "/settings.json", JSON.stringify(settings, null, 2));
```

## Sık yapılan hatalar

- Yedek değerin her hatada döneceğini sanmak: yalnızca eksik dosya (`ENOENT`) yutulur.
- Metin olmayan bir yedek vermek; tür `string`dir, sonucu kendiniz ayrıştırın.
- Dosya var mı diye bakmak için kullanmak: içeriği tam olarak yedek değer olan gerçek bir dosya aynı görünür.
  Bunun için `exists` kullanın.
