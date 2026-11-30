`subFs`, bir dosya sisteminin tek bir klasörünü kendi başına bir dosya sistemi haline getirir. Görünümle çalışan kod o
klasörü `/` olarak görür: `subFs(fs, "/packages/app")` içindeki `"/src/a.ts"` gerçekte `/packages/app/src/a.ts`'tir.
Bir araca yalnızca dokunması gereken kısmı vermenizi sağlar; örneğin birkaç depo barındıran bir projedeki tek bir
depo.

## Ne zaman kullanılır

- Proje klasörünün bir alt klasöründe git deposu (ya da paket) var ve `march/git` ya da kodunuz depoyu `/`'de bekliyor:
  **subFs(fs, "/repo")**.
- Bir bileşenin büyük projenin yalnızca tek klasörünü görmesini istiyorsunuz.
- Birkaç dosya sistemini tek ağaçta birleştirmek ters işlemdir: `mountFs` kullanın.

## Nasıl çalışır

`subFs`, `FileSystem` yöntemlerine sahip yeni bir nesne döndürür. Verdiğiniz her yol `root`'a eklenir ve asıl dosya
sistemine iletilir; veri asıl sistemde durur, bu yüzden görünüm üzerinden yazılanlar üst sistemden de görünür. Hiçbir
şey kopyalanmaz.

- `kind` ve `caps` üst sistemin değerleridir; bir `localFs` görünümü hâlâ `"local"` der.
- `readFile` hataları, `FsError.path` görünümün gördüğü yolu (`/missing.txt`) taşıyacak şekilde yeniden yazılır.
- Üst sistemde `watch` varsa görünüm yalnızca `root` içindeki değişiklikleri, yolları ona göre kısaltarak bildirir;
  üst sistemde yoksa görünümde de yoktur.
- Yollar birleştirilmeden önce normalize edilir (`..` çözülür); `"../x"` görünümden dışarı çıkamaz.

## Parametreler

- `fs` — içine bakılacak dosya sistemi.
- `root` — `fs` içinde mutlak bir klasör yolu (`"/packages/app"`); normalize edilir.

Bir `FileSystem` döndürür.

## Örnek

```ts
import { idbFs, subFs, writeText, readText } from "march/fs";

const project = idbFs("workspace");
await writeText(project, "/web/package.json", "{}");

// Treat /web as the whole world.
const web = subFs(project, "/web");
console.log(await readText(web, "/package.json")); // "{}"
web.watch?.("/", (changes) => console.log(changes.map((c) => c.path))); // ["/src/main.ts"]
await writeText(web, "/src/main.ts", "export {}"); // really /web/src/main.ts
```

## Sık yapılan hatalar

- Görünümün yollarını üst sistemin yollarıyla karıştırmak. `"/src/a.ts"` ikisinde farklı dosyalardır.
- Görünümün kökünün dışına ulaşmasını beklemek: kökün üstündeki hiçbir şeyi adlandıramaz.
