`updateAt(root, path, fn)`, `path`'teki girdinin `fn(eskiDeğer)` ile değiştirildiği yeni bir JSON değeri döndürür. Hiçbir
şey yerinde değiştirilmez: yalnız o girdiye inen yoldaki nesneler ve diziler kopyalanır, geri kalan her şey eski değerle
paylaşılır. Sinyallerin ve `TreeEditor`'ın ihtiyaç duyduğu değişmez güncelleme budur: sonucu geri ata
(`$config = updateAt(...)`), değişiklik fark edilir; eski kopya geri al için geçerli kalır. Diğer yardımcılar
(`removeAt`, `renameAt`, `insertAfter`) bunun üzerine kurulur.

## Ne zaman kullanılır

- Bir JSON sinyalinin derindeki tek değerini, tamamını klonlamadan ve değiştirmeden güncelliyorsun.
- Geri al gerekiyor: eski kökü tut; yenisi yalnız yol boyunca farklıdır.
- Okumak için `getAt`; silmek, yeniden adlandırmak ya da araya eklemek için ilgili yardımcılar.

## Parametreler

- `root` — başlanacak JSON değeri. Değiştirilmez.
- `p` — bir `JsonPath` (anahtarlar ve indeksler). Yol boşsa sonuç `fn(root)`'tur.
- `fn` — yoldaki mevcut değeri alır (henüz yoksa `undefined`) ve yenisini döndürür.

## Dönüş değeri

Yeni bir kök. Yoldaki kaplar yüzeysel kopyadır (diziler dizi, nesneler nesne kalır); kardeşler kimliklerini korur; yani
onlar üzerindeki `===` karşılaştırmaları ve önbelleğe alınmış görünümler geçerli kalır.

## Örnek

```tsx
import { updateAt, getAt } from "march/ui";

let $config = { servers: [{ host: "a.example", port: 80 }], debug: false };

function bumpPort() {
  // only $config, servers and servers[0] are new objects
  $config = updateAt($config, ["servers", 0, "port"], (old) => (old as number) + 1) as typeof $config;
}

getAt($config, ["servers", 0, "port"]); // 81
updateAt({}, ["a", "b"], () => 1);      // { a: { b: 1 } }: missing steps become objects
```

## Sık yapılan hatalar

- Dönüş değerini yok saymak: orijinal asla değişmez, yalnız `updateAt(config, …)` yazmak hiçbir şey yapmaz.
- Olmayan bir dizi adımına yazmak: var olmayan bir şeyin içinden geçen yol, sonraki anahtar sayı olsa bile nesne (`{}`)
  oluşturur; diziyi önce kendin oluştur.
- `fn` içinde `old`'u değiştirip döndürmek: yazarken kopyalama güvencesi ortadan kalkar.
