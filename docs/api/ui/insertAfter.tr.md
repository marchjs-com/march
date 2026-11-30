`insertAfter(root, path, value, key?)`, bir JSON değerinin, `path`'teki girdinin hemen ardına yeni bir girdi eklenmiş
kopyasını döndürür. Dizide değer bir sonraki eleman olur; nesnede `key` adıyla, `path`'teki anahtarın hemen ardına
eklenir; böylece anahtar sırası anlamlı kalır. `TreeEditor` bunu "sonrasına ekle" ve "çoğalt" için kullanır: yeni satır,
kullandığın satırın altında belirir.

## Ne zaman kullanılır

- Sinyalde tutulan bir liste ya da nesnede, sona değil mevcut bir öğenin yanına öğe eklemek.
- Bir girdiyi çoğaltmak: `insertAfter(root, path, structuredClone(old), freeKey(parent, "item_copy"))`.
- Dizinin sonuna eklemek için yeni diziyi kendin kur ya da `updateAt` kullan.

## Parametreler

- `root` — JSON değeri (değiştirilmez).
- `p` — ardına eklenecek girdinin yolu. En az bir adım ister: son adım, arkasına eklenecek indeks ya da anahtardır.
- `value` — eklenecek değer.
- `key` — üst öğe nesneyse yeni girdinin adı. Dizilerde yok sayılır. Eksik ya da zaten alınmış bir anahtar boş bir ad
  (`key`, `key2`, …) alır; hiçbir şeyin üzerine yazılmaz.

## Dönüş değeri

Yeni bir kök. Üst öğe diziyse `value`'nun indeks + 1'e eklendiği yeni dizi (sonraki öğeler bir kayar); nesneyse `key: value`
çiftinin `p`'deki anahtarın hemen ardına yerleştirildiği yeni nesne. `p` nesnede hiçbir anahtarı göstermiyorsa girdi sona
eklenir.

## Örnek

```tsx
import { insertAfter, freeKey, getAt } from "march/ui";

let $doc = { steps: ["plan", "build"], limits: { cpu: 2, ram: 4 } };

// array: new item after index 0
$doc = insertAfter($doc, ["steps", 0], "review") as typeof $doc; // ["plan", "review", "build"]

// object: a new key after "cpu", named so that it does not clash
const key = freeKey($doc.limits, "disk");
$doc = insertAfter($doc, ["limits", "cpu"], 10, key) as typeof $doc; // { cpu, disk: 10, ram }
getAt($doc, ["limits", "disk"]); // 10
```

## Sık yapılan hatalar

- Nesne için `key`'i unutmak: girdi seçtiğin bir adla değil, üretilen bir adla (`key`, `key2`, …) saklanır. İstediğin adı
  ver; adı bilmen gerekiyorsa `freeKey` kullan.
- Zaten var olan bir `key` vermek: yeni girdi boş bir ad alır (var olan hiçbir zaman ezilmez); yani verdiğin adın altında
  olmayabilir.
- Ardına eklenecek kardeşin yolu yerine üst öğenin yolunu vermek: nesnede bilinmeyen bir çıpa girdiyi sona ekler.
