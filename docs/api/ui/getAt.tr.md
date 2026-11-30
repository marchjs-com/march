`getAt(root, path)` bir JSON değerinin içinde bir yolun gösterdiği değeri okur: `getAt(config, ["servers", 1, "host"])`,
`config.servers[1].host` ile aynıdır; ama `servers` yoksa çökme riski taşımaz. Yol, nesne anahtarları ve dizi
indekslerinden oluşan bir dizidir. Hiç hata fırlatmaz: bir adım hiçbir yere gitmiyorsa `undefined` döner.

## Ne zaman kullanılır

- Elinde bir yol var (`TreeEditor` satırından, `validateJson` hatasından, kullanıcı girdisinden kurulmuş) ve gösterdiği
  değer gerekiyor.
- Parçaları eksik olabilecek derin bir değeri okumak; dinamik bir yol için isteğe bağlı zincir söz dizimi kullanılamayan
  yerlerde.
- Bir yola yazmak için `updateAt`, silmek için `removeAt`.

## Parametreler

- `root` — okunacak JSON değeri (herhangi bir değer).
- `p` — bir `JsonPath`, dize ve sayı dizisi. Boş dizi `root`'un kendisini verir.

## Dönüş değeri

Değer; bir adım yoksa ya da nesne veya dizi olmayan bir şeyin (`null`, sayı, dize) içinden geçiyorsa `undefined`.
Değeri `undefined` olan bir anahtar ile eksik anahtar birbirinden ayırt edilemez.

## Örnek

```ts
import { getAt } from "march/ui";

const config = { servers: [{ host: "a.example" }, { host: "b.example" }], debug: false };

getAt(config, ["servers", 1, "host"]); // "b.example"
getAt(config, ["servers", 5, "host"]); // undefined
getAt(config, ["debug", "x"]);         // undefined: false is not a container
getAt(config, []);                     // the whole config
```

## Sık yapılan hatalar

- Noktalı dize vermek (`"servers.1.host"`): yol bir dizidir, `["servers", 1, "host"]`. TypeScript dizeyi reddeder,
  çalışma zamanında dizi olmayan bir yol hata değil `undefined` verir; bu da eksik bir değer gibi görünür.
- Dizenin karakterlerini beklemek: dize dolaşılmaz (`getAt("abc", [0])` `undefined` verir).
- `undefined`'ı "anahtar yok" saymak: `{ a: undefined }` aynı yanıtı verir.
