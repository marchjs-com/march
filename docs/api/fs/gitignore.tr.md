`gitignore(text, base = "/")`, bir `.gitignore` dosyasının metnini evet/hayır fonksiyonuna çevirir:
`(path, isDir) => true`, yol yok sayılıyorsa. `walk` ya da `copy` fonksiyonuna `ignore` olarak verin; böylece
`node_modules`, derleme çıktısı ve Git'in izlemeyeceği diğer dosyalar dışarıda kalır.

## Ne zaman kullanılır

- Yok sayılan dosyalar olmadan bir projeyi listelerken, kopyalarken, zipler (`toZip`) ya da ararken.
- Proje kökünde tek bir `.gitignore` varsa. Bir şeyi yeniden dahil edebilen iç içe `.gitignore` dosyalarında
  `ignoreRules` kullanın.
- Kendi kısa desen listeniz için: `gitignore("node_modules/\ndist/\n*.log")`.

## Nasıl çalışır

Metin satırlara bölünüp bir kez ayrıştırılır; dönen fonksiyon yalnızca yolları sınar. Git'teki gibi desteklenenler:

- boş satırlar ve `# yorumlar` atlanır; sondaki boşluklar kırpılır;
- `*` tek bir yol parçası içinde, `?` tek karakterle, `[abc]` / `[!abc]` bir sınıfla, `**` istenen sayıda klasörle
  eşleşir (`**/x`, `a/**/b`, `x/**`);
- içinde `/` olmayan desen (`*.log`) her derinlikte eşleşir; içinde `/` olan (`src/gen`) ya da başında `/` olan desen
  `.gitignore` dosyasının klasörüne bağlanır;
- sondaki `/` (`dist/`) yalnızca klasörlerle eşleşir; bu yüzden klasörler için `isDir` değerini `true` verin (`walk`
  bunu yapar);
- `!desen` tersler: son eşleşen kural kazanır;
- `\#` ve `\!` düz `#` ya da `!` karakteriyle eşleşir.

**Yok sayılan klasörün içindeki yol da yok sayılır** ve (Git'te olduğu gibi) bir `!` kuralı onu geri getiremez.
`path` mutlak ya da `base` klasörüne (`.gitignore` dosyasının bulunduğu klasör) göreli olabilir; `base` dışındaki yollar
ve `base` kendisi asla yok sayılmaz. Fonksiyon hiçbir dosya sistemini okumaz.

## Parametreler

- `text` — bir `.gitignore` dosyasının içeriği.
- `base` — o dosyanın bulunduğu klasör. Varsayılan `"/"`.

`IgnoreFn` döner: `(path: string, isDir?: boolean) => boolean`.

## Örnek

```ts
import { memoryFs, gitignore, readTextOr, walk } from "march/fs";

const fs = memoryFs({
  ".gitignore": "node_modules/\ndist/\n*.log\n!keep.log\n",
  "src/app.ts": "export {}",
  "dist/app.js": "",
  "debug.log": "",
  "keep.log": "",
});

const ignore = gitignore(await readTextOr(fs, "/.gitignore"));
ignore("/debug.log");        // true
ignore("/keep.log");         // false
ignore("/dist", true);       // true
ignore("/dist/app.js");      // true (inside an ignored folder)

for await (const f of walk(fs, "/", { ignore })) console.log(f.path); // /.gitignore, /keep.log, /src, /src/app.ts
```

## Sık yapılan hatalar

- Kendiniz çağırırken `isDir` vermeyi unutmak: `isDir: true` olmadan `dist/` deseni `/dist` yoluyla eşleşmez.
- `!` kuralının yok sayılan klasördeki dosyayı kurtarmasını beklemek; klasörü başka bir şekilde yok sayın.
- İç içe `.gitignore` dosyaları için kullanmak: `ignoreRules` kullanın.
