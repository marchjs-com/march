`basename`, bir yolun son parçasını, yani dosya ya da klasörün adını verir: `"/src/a.ts"` için `"a.ts"`. Kökün adı
yoktur; `basename("/")` boş metindir.

## Ne zaman kullanılır

- Bir sekmede, ağaç satırında ya da başlıkta dosya adını göstermek için.
- Dosyayı başka klasöre aynı adla kopyalamak için: `join(hedefKlasor, basename(path))`.
- Klasör kısmı için `dirname`, yalnızca uzantı için `extname` kullanın.

## Nasıl çalışır

Yol normalize edilir (sondaki eğik çizgi fark etmez: `"/src/"` için `"src"` döner) ve son `/` işaretinden sonraki
metin verilir. Dosya sisteminden bir şey okumaz; yolun var olup olmadığını ya da dosya mı klasör mü olduğunu bilmez.
Node'daki `path.basename`'in aksine uzantıyı kırpan ikinci bir argüman yoktur; bunu `extname` ile kendiniz yaparsınız.

## Parametreler

- `path` — herhangi bir yol metni. `string` döner (kök için boş).

## Örnek

```ts
import { basename, extname, join, memoryFs } from "march/fs";

const fs = memoryFs({ "/docs/readme.md": "# Hi" });

// copy a file into another folder under its own name
const from = "/docs/readme.md";
await fs.writeFile(join("/backup", basename(from)), await fs.readFile(from)); // /backup/readme.md

// the name without its extension
const stem = (p: string) => basename(p).slice(0, basename(p).length - extname(p).length);
stem("/src/app.test.ts"); // "app.test"
basename("/");            // ""
```

## Sık yapılan hatalar

- `"/"` için dönen boş metni hata saymak; yol kök olabiliyorsa bunu ayrıca kontrol edin.
- Node'daki gibi ikinci bir `suffix` argümanı aramak: yoktur.
