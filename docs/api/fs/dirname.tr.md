`dirname`, bir yolun bulunduğu klasörü verir: `"/src/a.ts"` için `"/src"`. Node'daki `path.dirname`'in karşılığıdır ve
`march/fs`'in normalize edilmiş mutlak yollarıyla çalışır.

## Ne zaman kullanılır

- Bir dosyayı yazmadan önce oluşturulacak ya da listelenecek klasörü bulmak, ya da bir ekmek kırıntısı (breadcrumb)
  göstermek için.
- Ağaçta birer birer yukarı çıkarken, örneğin her üst klasörde `/.gitignore` ya da `/package.json` ararken.
- Dosyanın kendi adı için `basename`, klasör ile adı birleştirmek için `join` kullanın.

## Nasıl çalışır

Yol önce normalize edilir, sonra son `/` ve sonrası kesilir. Kökteki bir dosya da kökün kendisi de `"/"` verir; bu
yüzden `dirname` ile yukarı çıkan bir döngü her zaman `"/"` noktasında biter. Dosya sistemine hiç bakılmaz: yolun var
olması ya da dosya mı klasör mü olduğu fark etmez (`dirname("/src/lib")` iki durumda da `"/src"` olur).

## Parametreler

- `path` — herhangi bir yol metni (göreli girdi kökten okunur, ters eğik çizgi `/` sayılır). Normalize edilmiş
  `string` döner.

## Örnek

```ts
import { dirname, join, memoryFs } from "march/fs";

const fs = memoryFs({ "/package.json": "{}", "/src/ui/Button.tsx": "export {}" });

// climb from a file to the nearest folder that holds package.json
async function projectRoot(path: string): Promise<string | null> {
  for (let dir = dirname(path); ; dir = dirname(dir)) {
    if (await fs.stat(join(dir, "package.json"))) return dir;
    if (dir === "/") return null; // dirname("/") is "/": stop here
  }
}
await projectRoot("/src/ui/Button.tsx"); // "/"
```

## Sık yapılan hatalar

- `dirname` boş metin dönene kadar döngü kurmak: asla dönmez; sonuç `"/"` olunca durun.
- `dirname("/")` değerinin kökün üst klasörü olmasını beklemek; kökün üstü yoktur, kendisini döndürür.
