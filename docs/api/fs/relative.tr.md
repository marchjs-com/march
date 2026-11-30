`relative(dir, path)`, `path` yolunu `dir` klasöründen görünen hâliyle verir: `relative("/src", "/src/ui/a.ts")` sonucu
`"ui/a.ts"`. Sonucun başında eğik çizgi yoktur; böylece başka bir köke `join` ile eklenebilir. `copy`, bir dosyayı bir
ağaçtan ötekine bu şekilde eşler.

## Ne zaman kullanılır

- Bir yolu proje köküne ya da bir panelin klasörüne göre göstermek için.
- Kökü değiştirmek için: bir klasörün içindeki yolun göreli kısmını başka bir klasörün altına koymak
  (`join(yeniKok, relative(eskiKok, path))`).
- Yol `dir` dışında olabilirse önce `isInside` ile kontrol edin.

## Nasıl çalışır

İki argüman da normalize edilir. Eşitlerse sonuç `""` olur. `dir` `"/"` ise sonuç yolun başındaki `/` atılmış hâlidir.
Aksi hâlde `path` metninin ilk `dir.length + 1` karakterini keser. Hepsi bu: `path` yolunun `dir` içinde olduğunu
varsayar, bunu **kontrol etmez** ve hiçbir zaman `..` parçası üretmez. Dosya sistemi okunmaz.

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

// guard the unchecked case
const safe = (dir: string, p: string) => (isInside(p, dir) ? relative(dir, p) : null);
safe("/old", "/elsewhere/x");   // null
```

## Sık yapılan hatalar

- `dir` dışındaki bir yolla çağırmak: sonuç `../` içeren bir yol değil, metinden anlamsız bir kesittir.
- Argüman sırasını karıştırmak: burada klasör önce gelir (`isInside` içinde ise önce yol gelir).
