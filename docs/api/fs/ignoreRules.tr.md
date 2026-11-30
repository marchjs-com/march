`ignoreRules(text, base = "/")`, bir `.gitignore` dosyasını `gitignore` gibi ayrıştırır; ancak fonksiyonu üç değerle
cevap verir: `true` (yok sayılır), `false` (bir `!` kuralıyla açıkça yeniden dahil edildi) ya da `undefined` ("bu
dosyanın bu konuda görüşü yok"). Üçüncü cevap, birkaç `.gitignore` dosyasını Git'in yaptığı gibi üst üste koymanızı
sağlar.

## Ne zaman kullanılır

- Alt klasörlerde `.gitignore` dosyaları olan projede (monorepo): önce en derindeki dosyaya, sonra bir üsttekine sorun.
- "Yok sayılmıyor" ile "yeniden dahil edildi" arasındaki farkı bilmesi gereken araçlarda.
- Tek kök dosya ve düz evet/hayır cevabı için `gitignore` daha basittir.

## Nasıl çalışır

Kurallar bir kez ayrıştırılır ve dosya sırasıyla sınanır; **son eşleşen kural kazanır**. Desen sözdizimi `gitignore`
ile aynıdır (`*`, `**`, `?`, `[…]`, baştaki ya da ortadaki `/` bağları, klasör için sondaki `/`, `!` terslemesi,
`#` yorumları). İki farkı var: cevap üç değerlidir ve yolun *üstündeki bir klasörle* eşleşen kural yolla da eşleşir;
yani `build/`, `/build/out/a.js` için `true` yapar. `gitignore`'dan farklı olarak, sonraki bir `!` kuralı böyle bir yol
için `false` cevabı verebilir. `path` mutlak ya da bu `.gitignore` dosyasının klasörü olan `base` klasörüne göreli
olur; `base` dışındaki bir yol (ya da `base` kendisi) `undefined` alır; böylece iç içe bir dosya kendi klasörü
dışındaki dosyalara karar vermez.

İç içe dosyaları birleştirmek için `[klasör, kurallar]` çiftlerini toplayın ve en derin klasörden yukarı doğru gezin:
`undefined` olmayan ilk cevap sonuçtur.

## Parametreler

- `text` — bir `.gitignore` dosyasının içeriği.
- `base` — o dosyanın bulunduğu klasör. Varsayılan `"/"`.

`(path: string, isDir?: boolean) => boolean | undefined` döner.

## Örnek

```ts
import { ignoreRules, isInside } from "march/fs";

// /.gitignore ignores *.log, /packages/app/.gitignore re-includes one
const levels = [
  ["/packages/app", ignoreRules("!important.log\n", "/packages/app")],
  ["/", ignoreRules("*.log\nbuild/\n")],
] as const; // deepest first

function isIgnored(path: string, isDir = false): boolean {
  for (const [dir, rules] of levels) {
    if (!isInside(path, dir)) continue;
    const answer = rules(path, isDir);
    if (answer !== undefined) return answer; // the nearest .gitignore with an opinion decides
  }
  return false;
}

isIgnored("/packages/app/debug.log");      // true  (root rule)
isIgnored("/packages/app/important.log");  // false (re-included below)
isIgnored("/packages/app/src/a.ts");       // false
```

## Sık yapılan hatalar

- `undefined` değerini "yok sayılır", `false` değerini "kural yok" saymak: `false`, bir `!` kuralının eşleştiği
  anlamına gelir.
- Önce en sığ dosyaya sormak: derindeki dosyanın cevap verme şansı olmalı.
- Yanlış `base` vermek: desenler kendi `.gitignore` dosyalarının klasörüne bağlanır.
