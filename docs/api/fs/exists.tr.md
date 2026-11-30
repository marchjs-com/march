`exists(fs, path)`, bir yolda bir şey (dosya ya da klasör) olup olmadığını söyler. Eksik yol için hata atmak yerine
`null` döndüren `fs.stat` üzerine kurulmuş tek satırlık bir denetimdir.

## Ne zaman kullanılır

- Dosya oluşturup oluşturmamaya, üzerine yazmadan önce sormaya ya da "Aç" ile "Oluştur" düğmesi göstermeye karar
  vermek için.
- `/.git` ya da `/package.json` gibi bir işaret dosyasını denetlemek için.
- Dosya olup olmadığını, boyutunu ya da etag değerini de bilmek istiyorsanız `fs.stat(path)` çağırıp sonucu tutun:
  önce `exists` sonra `stat` çağırmak iki okuma demektir.

## Nasıl çalışır

`exists`, `fs.stat(path)` sonucunu bekler ve `null` değilse `true` döndürür. Dosya ile klasörü ayırmaz. Eksik yol hata
atmaz; sağlayıcıdaki izin sorunları (`EACCES`) ise yine reddedilebilir. Cevap anlık bir görüntüdür: başka bir sekme ya
da program yolu hemen sonra oluşturabilir veya silebilir. "Yalnızca değişmediyse yaz" için `exists` ardından
`writeFile` yerine `saveChecked` kullanın.

## Parametreler

- `fs` — herhangi bir `FileSystem`.
- `path` — mutlak yol.

`Promise<boolean>` döner.

## Örnek

```ts
import { memoryFs, exists, writeText } from "march/fs";

const fs = memoryFs({ "/src/app.tsx": "export default () => <p>Hi</p>" });

await exists(fs, "/src/app.tsx"); // true
await exists(fs, "/src");         // true (a folder counts)
await exists(fs, "/nope.txt");    // false

// create a file only if there is none yet
if (!(await exists(fs, "/README.md"))) await writeText(fs, "/README.md", "# New project");
```

## Sık yapılan hatalar

- Bir kilit gibi görmek: `exists` ile yazma arasında başka biri dosyayı oluşturabilir.
- Dosya ile klasörü ayırt etmek için kullanmak; `(await fs.stat(path))?.type` kullanın.
