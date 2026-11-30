`join`, yol parçalarını birleştirir ve tek, temiz, mutlak bir yol döndürür. Bir klasörden ve bir addan dosya yolunu
(`join(dir, entry.name)`) çift ya da eksik eğik çizgi dert etmeden kurmanın yoludur.

## Ne zaman kullanılır

- Klasör ve addan alt yol kurarken; `walk` ve `copy` içeride tam olarak bunu yapar.
- Kurduğunuz yolun içindeki `..` ya da `.` değerlerini çözmek için: `join("/src", "../lib", "a.ts")` sonucu
  `"/lib/a.ts"` olur.
- Yalnızca klasör kısmı için `dirname`, bir klasöre göre göreli yol için `relative` kullanın.

## Nasıl çalışır

`join(...parts)` parçaları `/` ile art arda ekler ve sonucu `normalize`'dan geçirir. Yani sonuç her zaman `/` ile
başlar, `.`/`..`/boş parça içermez ve kökün üstüne çıkamaz. Node'un `path.join` ve `path.resolve` fonksiyonlarından
farkı: sonradan gelen mutlak bir parça yolu baştan başlatmaz; `join("/a", "/b")` sonucu `"/b"` değil `"/a/b"` olur.
Hiçbir dosya sistemine okuma ya da yazma yapılmaz.

## Parametreler

- `...parts` — istediğiniz kadar metin (klasör adı, dosya adı, tam alt yol). Hiç parça verilmezse sonuç `"/"` olur.

Normalize edilmiş `string` döner.

## Örnek

```ts
import { join, memoryFs } from "march/fs";

const fs = memoryFs({ "src/a.ts": "a", "src/b.ts": "b" });

// list a folder and turn its entry names into full paths
const names = (await fs.readdir("/src")).map((e) => join("/src", e.name));
// ["/src/a.ts", "/src/b.ts"] (any order)

join("/src", "../lib", "a.ts"); // "/lib/a.ts"
join("/a", "/b");               // "/a/b"  (not "/b" as in Node)
```

## Sık yapılan hatalar

- Node'daki gibi mutlak bir argümanın önceki parçaları geçersiz kılmasını beklemek: burada hepsi eklenir.
- Yolu şablon metinle kurmak (`${dir}/${name}`): `dir` kök `"/"` ise normalize edilene kadar `"//name"` çıkar.
  `join` bunu düzeltir.
