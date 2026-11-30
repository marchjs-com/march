`writeText(fs, path, text)` bir metni UTF-8 olarak dosyaya yazar; dosyayı ve eksik üst klasörleri oluşturur.
`readText`'in karşılığıdır ve bayt düşünmeden herhangi bir `FileSystem`'e (bellek, IndexedDB, diskteki klasör, zip)
metin yazmanın tek satırlık yoludur.

## Ne zaman kullanılır

- Kaynak kod, JSON, markdown ya da herhangi bir metin kaydederken: **writeText**.
- İkili veri (resim, zip): `fs.writeFile(path, bytes)` ile bir `Uint8Array` yazın.
- Kullanıcının başka yerde düzenlemiş olabileceği, körlemesine ezilmemesi gereken dosya: `saveChecked`.

## Nasıl çalışır

`writeText`, tam olarak `fs.writeFile(path, text)`'tir: her sağlayıcının `writeFile`'ı metin kabul eder ve UTF-8
kodlar. Dosya varsa yerine yazar, gerekirse üst klasörleri oluşturur ve veri saklanınca çözülen bir promise döndürür.
Yazamayan (salt okunur) sağlayıcı `FsError` ile reddeder. Dosya sistemini izleyenler yol için bir `add` (yeni dosya)
ya da `change` görür.

## Parametreler

- `fs` — yazılacak `FileSystem`.
- `path` — mutlak POSIX yolu (`"/src/app.tsx"`).
- `text` — içerik.

`Promise<void>` döndürür.

## Örnek

```ts
import { memoryFs, writeText, readText } from "march/fs";

const fs = memoryFs();
fs.watch?.("/", (changes) => console.log(changes)); // [{ path: "/src/app.tsx", type: "add" }], then "change"
await writeText(fs, "/src/app.tsx", "export default () => <p>Hi</p>"); // /src is created too
await writeText(fs, "/src/app.tsx", "export default () => <p>Hello</p>");
console.log(await readText(fs, "/src/app.tsx"));
```

## Sık yapılan hatalar

- İkili dosyalar için kullanmak: metin UTF-8 kodlanır, rastgele bayt tutamaz.
- Başka yerde düzenlenen bir dosyayı `saveChecked` olmadan yazmak: diğer değişiklik uyarısız kaybolur.
- `await` unutmak: çağrı döndüğünde yazma bitmemiştir.
