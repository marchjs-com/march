`normalize`, verdiğiniz her yol metnini `march/fs` fonksiyonlarının kullandığı tek biçime çevirir: mutlak, POSIX
tarzı, başta tek bir `/` olan, içinde `.`, `..`, çift ya da sondaki eğik çizgi bulunmayan yol. Her sağlayıcı size gelen
yola ilk iş bunu uygular; bu yüzden `"src//lib/../a.ts"` ile `"/src/a.ts"` hep aynı dosya demektir.

## Ne zaman kullanılır

- Yolları kendiniz karşılaştırır ya da saklarsanız (Map anahtarı, "son açılanlar" listesi, ağaçta açık klasör kümesi):
  aynı dosyanın iki yazılışı eşit çıksın diye önce normalize edin.
- Kullanıcıdan, zip girdisinden ya da Windows tarzı bir metinden gelen yolu başka bir yol kurmadan önce temizlemek için.
- `readText`, `writeText` veya `fs.readFile` çağırmadan önce gerekmez: onlar kendileri normalize eder.

## Nasıl çalışır

Önce her `\` karakterini `/` yapar, sonra `/` ile böler; boş parçaları ve `.` değerini atar, her `..` bir önceki
parçayı siler. En üstteki `..` yok sayılır; yani normalize edilmiş bir yol kökün dışına çıkamaz:
`normalize("/../../etc")` sonucu `"/etc"` olur. Göreli girdi köke göre sayılır (`"a/b"` → `"/a/b"`), boş metin `"/"`
olur. Hiçbir G/Ç yapmaz, dosya sistemine dokunmaz.

## Parametreler

- `path` — herhangi bir metin. Normalize edilmiş `string` döner; asla boş değildir, her zaman `/` ile başlar.

## Örnek

```ts
import { normalize } from "march/fs";

normalize("a//b/../c/");       // "/a/c"
normalize("src\app\main.ts"); // "/src/app/main.ts"
normalize("../../x");          // "/x"  (cannot escape the root)
normalize("");                 // "/"
```

## Sık yapılan hatalar

- "Geçerli klasör"e göre çözmesini beklemek: öyle bir kavram yok, göreli yollar `/` ile başlar.
- URL ya da `file://` adresleri için kullanmak; yalnızca eğik çizgiyle ayrılmış yolları anlar.
