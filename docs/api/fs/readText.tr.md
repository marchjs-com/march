`readText(fs, path)`, herhangi bir `march/fs` dosya sisteminden bir dosyayı okur ve içeriğini metin olarak döndürür.
Kaynak kod, JSON ya da not okumanın gündelik yoludur: dosya sistemi baytları saklar, bu yardımcı onları UTF-8 olarak
çözer.

## Ne zaman kullanılır

- Bir metin dosyasını okumak için: `await readText(fs, "/src/app.tsx")`.
- Henüz var olmayabilecek bir dosya için `readText` yerine `readTextOr` kullanın; hata atmaz, yedek değeri döndürür.
- İkili veri (görsel, zip) okuyacaksanız `fs.readFile(path)` çağırıp `Uint8Array` olarak tutun.
- Metni geri yazmak için: `writeText(fs, path, text)`.

## Nasıl çalışır

`fs.readFile(path)` çağırır ve baytları UTF-8 `TextDecoder` ile çözer. Çözücü hoşgörülüdür: geçersiz bayt dizileri hata
yerine yerine koyma karakterine dönüşür; yani ikili bir dosyayı metin diye okursanız hata değil anlamsız metin alırsınız.
Okuma bir kez yapılır; önbellek yoktur, izleme de yoktur (değişiklikleri duymak için `fs.watch` kullanın).

## Parametreler

- `fs` — herhangi bir `FileSystem` (`memoryFs()`, `idbFs()`, `localFs()`, `mountFs()` vb.).
- `path` — `"/src/app.tsx"` gibi mutlak yol; normalize edilir.

`Promise<string>` döner. Başarısızlıkta `FsError` ile reddedilir: dosya yoksa `ENOENT`, yol bir klasörse `EISDIR`,
tarayıcı erişimi reddettiyse `EACCES`.

## Örnek

```ts
import { memoryFs, readText, writeText, FsError } from "march/fs";

const fs = memoryFs({ "/notes/todo.md": "- ship the docs" });

console.log(await readText(fs, "/notes/todo.md")); // "- ship the docs"

try {
  await readText(fs, "/notes/missing.md");
} catch (e) {
  if (e instanceof FsError && e.code === "ENOENT") console.log("no such note");
  else throw e;
}
```

## Sık yapılan hatalar

- `await` yazmayı unutmak: fonksiyon asenkrondur, `march/fs` içindeki her okuma öyledir.
- Büyük bir ikili dosyayı metin diye okumak; `readFile` kullanın.
- Her hatayı "yok" saymak: `e.code` değerine bakın, çünkü `EACCES` ve `EISDIR` başka anlama gelir.
