`relative(dir, path)`, `path` yolunu `dir` klasöründen görünen hâliyle verir: `relative("/src", "/src/ui/a.ts")` sonucu
`"ui/a.ts"`. Sonucun başında eğik çizgi yoktur; böylece başka bir köke `join` ile eklenebilir. `copy`, bir dosyayı bir
ağaçtan ötekine bu şekilde eşler.

## Ne zaman kullanılır

- Bir yolu proje köküne ya da bir panelin klasörüne göre göstermek için.
- Kökü değiştirmek için: bir klasörün içindeki yolun göreli kısmını başka bir klasörün altına koymak
  (`join(yeniKok, relative(eskiKok, path))`).
- `dir` dışındaki yol sorun değildir: `../` adımları gelir (`relative("/src", "/lib/b.ts")` sonucu `"../lib/b.ts"`). Yolun `dir`
  içinde kalması gerekiyorsa önce `isInside` ile kontrol edin.

## Nasıl çalışır

İki argüman da normalize edilir ve parçalara ayrılır. İkisinin baştaki ortak parçaları atılır; `dir`'den kalan her parça bir
`..` olur, ardından `path`'ten kalanlar gelir. Eşitlerse sonuç `""` olur. `dir` `"/"` ise sonuç yolun başındaki `/` atılmış
hâlidir. Yani `dir` dışındaki yol `../` adımları verir. Dosya sistemi okunmaz.

## Parametreler

- `dir` — taban klasör.
- `path` — ona göre ifade edilecek yol.

Başında eğik çizgi olmayan bir `string` döner (klasörün kendisi için boş).

## Örnek

```ts
import { relative, join, isInside } from "march/fs";

// re-root two paths from /old to /new (copying the bytes is up to you)
const moved = ["/old/src/a.ts", "/old/src/ui/b.ts"].map((p) => join("/new", relative("/old", p)));
// ["/new/src/a.ts", "/new/src/ui/b.ts"]

relative("/old", "/old");       // ""
relative("/", "/old/src/a.ts"); // "old/src/a.ts"

relative("/old/src", "/old/lib/b.ts"); // "../lib/b.ts" (outside: steps up)

// when the path must stay inside the folder, guard it
const safe = (dir: string, p: string) => (isInside(p, dir) ? relative(dir, p) : null);
safe("/old", "/elsewhere/x");   // null
```

## Sık yapılan hatalar

- `dir` dışındaki bir yolun sonucunu bakmadan başka bir köke `join` etmek: sonuç `../` ile başlar, yani `join` o kökün dışına çıkar.
  Bunun olmaması gerekiyorsa `isInside` ile kontrol edin.
- Argüman sırasını karıştırmak: burada klasör önce gelir (`isInside` içinde ise önce yol gelir).
