`isInside(path, dir)`, `path` yolunun `dir` klasörünün kendisi mi yoksa altındaki bir yol mu olduğunu söyler. Yolu bütün
parçalarıyla karşılaştırır; bu yüzden `"/srcx/a.ts"` metin olarak aynı başladığı hâlde `"/src"` klasörünün içinde
sayılmaz.

## Ne zaman kullanılır

- Bir işlemi bir klasörle sınırlamak için: proje kökünün dışında silme ya da yazmayı reddetmek.
- İzleyicinin bildirdiği bir değişikliğin bir panelin gösterdiği klasörü ilgilendirip ilgilendirmediğine karar vermek.
- `relative(dir, path)` çağırmadan önce, sonucun `../` ile başlamaması gerekiyorsa (`dir` dışındaki yol `../` adımları verir).

## Nasıl çalışır

İki argüman da normalize edilir. Sonuç `dir` `"/"` ise (her şey kökün içindedir), ikisi eşitse ya da `path`
`dir + "/"` ile başlıyorsa `true` olur. `"/srcx"` yolunu `"/src"` dışında tutan sondaki `/` işaretidir. Dosya sistemine
dokunulmaz; saf metin karşılaştırmasıdır, dolayısıyla sembolik bağlar ve harf boyutu hesaba katılmaz (`"/Src"` yolu
`"/src"` içinde değildir).

## Parametreler

- `path` — sınanacak yol.
- `dir` — klasör. Klasörün kendisi de içeride sayılır.

`boolean` döner.

## Örnek

```ts
import { isInside, relative, memoryFs } from "march/fs";

const fs = memoryFs({ "/proj/src/a.ts": "a", "/other/b.ts": "b" });
const ROOT = "/proj";

// delete only inside the project
async function removeInProject(path: string): Promise<void> {
  if (!isInside(path, ROOT)) throw new Error("outside the project: " + path);
  await fs.rm(path, { recursive: true });
}

isInside("/proj/src/a.ts", ROOT);      // true
isInside("/proj", ROOT);               // true (the folder itself)
isInside("/projects/x", ROOT);         // false (different folder, same prefix)
isInside("/proj/../other/b.ts", ROOT); // false (normalized to /other/b.ts)
relative(ROOT, "/proj/src/a.ts");      // "src/a.ts"
```

## Sık yapılan hatalar

- Yerine `path.startsWith(dir)` kullanmak: `"/proj"` için `"/projects"` yolunu yanlışlıkla kabul eder.
- Argüman sırasını karıştırmak: önce sınanan yol, sonra klasör gelir.
