`keyAt(value, path)` bir kaydın içindeki anahtar yolunda bulunan değeri okur: `keyAt(note, "author.name")`. Yol dizisi
verirseniz değer dizisi döndürür; bileşik anahtarlar bu şekilde oluşur. `march/db`'nin bir kaydın anahtarını ve indeks
girdilerini hesaplamak için kullandığı yol aramasının aynısıdır.

## Ne zaman kullanılır

- Testlerde ya da veritabanını yansıtan kodda bir kaydın alacağı anahtar ya da indeks değerini bulmak
  (`keyAt(record, "updated")`).
- Birkaç alandan bileşik anahtar kurup `get` ile kayıt aramak (`keyAt(task, ["projectId", "due"])`).
- Başka kodda iç içe bir değeri okumak: yol sabitse sıradan özellik erişimi (`record.author.name`) daha basittir; yol
  veri olduğunda (bir yapılandırmadan ya da indeks tanımından gelen dizgi) `keyAt` kullanın.

## Nasıl çalışır

- **Dizgi** yol noktalardan bölünür ve her seferinde bir özellik yürünür: `"a.b.c"`, `value.a.b.c`'yi okur.
- Herhangi bir adım `null` ya da `undefined` ise sonuç `undefined` olur; eksik bir dalda hata fırlatmaz.
- Bir **yol dizisi**, her yol için aynı biçimde çözülmüş bir sonuç içeren dizi döndürür (`["id", "owner.name"]`,
  `[1, "Ada"]` verir). Eksik bir parça dizinin içinde `undefined` olur.
- İçinde nokta olan özellik adlarına erişilemez: nokta her zaman "daha derine in" demektir.
- Kendi ve miras özellikleri aynı şekilde okur; kaydı kopyalamaz ya da değiştirmez.

## Parametreler ve dönüş değeri

- `value`: kayıt (herhangi bir değer; ilkel bir değer daha derin adımlar için `undefined` verir).
- `path`: noktalı bir dizgi ya da noktalı dizgiler dizisi (`StoreSpec.key` ve `IndexSpec.path` ile aynı biçimler).
- `unknown` döndürür: değer ya da dizi yolu için değer dizisi.

## Örnek

```ts
import { keyAt } from "march/db";

const task = { id: 7, project: { id: "p1", owner: { name: "Ada" } }, due: 1790000000000 };

keyAt(task, "project.owner.name");       // "Ada"
keyAt(task, ["project.id", "due"]);      // ["p1", 1790000000000]  (a compound key)
keyAt(task, "project.team.lead");        // undefined (no error)
```

## Sık yapılan hatalar

- Eksik yol için hata beklemek: `undefined` döner; anahtar olarak kullanmadan önce sonucu denetleyin.
- İçinde nokta olan bir özellik adı kullanmak: erişilemez.
- Deponun `key`'i ya da bir indeks tanımıyla uyuşmayan bir yol verip kayıtların neden bulunmadığına şaşırmak:
  `openDb`'de bildirilen `key` ya da `path`'in aynısını kullanın.
