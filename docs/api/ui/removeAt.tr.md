`removeAt(root, path)`, bir JSON değerinin `path`'teki girdisi olmayan bir kopyasını döndürür. Girdinin üst öğesi nesneyse
anahtar kaybolur; diziyse eleman çıkarılır ve sonraki elemanlar bir indeks yukarı kayar. `updateAt` gibi girdisini asla
değiştirmez; sonucu sinyaline geri atarsın. `TreeEditor`'ın sil düğmesi ve Delete tuşu bunu çağırır.

## Ne zaman kullanılır

- Bir JSON sinyalinin içinden tek bir anahtarı ya da liste öğesini silmek.
- Kendi yapı düzenleyicini kurmak için `renameAt` ve `insertAfter` ile birlikte.
- Kökü boşaltmak için kullanma: boş yol kökü korur (aşağıya bak).

## Parametreler

- `root` — JSON değeri (değiştirilmez).
- `p` — silinecek girdinin yolu. En az bir adımı olmalı; son adım bırakılacak anahtar ya da indeks, öncesi üst öğeye
  götürür.

## Dönüş değeri

Yeni bir kök. Yoldaki kaplar kopyalanır, diğerleri paylaşılır. Üst öğe diziyse sonuç o indeksi içermeyen yeni bir dizidir
(`filter`); sonraki indeksler bir aşağı kayar.

## Örnek

```tsx
import { removeAt } from "march/ui";

let $data = { tags: ["a", "b", "c"], meta: { draft: true, id: 7 } };

$data = removeAt($data, ["tags", 1]) as typeof $data;      // tags: ["a", "c"]
$data = removeAt($data, ["meta", "draft"]) as typeof $data; // meta: { id: 7 }

removeAt($data, ["nope", "x"]); // path does not exist: throws, check with getAt first
```

## Sık yapılan hatalar

- Boş yolla çağırmak: silinecek bir üst öğe yoktur; kök olduğu gibi döner (kök korunur), boş belge dönmez. Yeni kökü kendin ata.
- Birkaç dizi öğesini eski indekslerle art arda silmek: her silmeden sonra indeksler kayar. En büyük indeksten başlayarak sil.
- Olmayan bir üst öğenin altında silmek: yardımcı denetlemez; önce `getAt` ile bak (üst öğe `undefined` ise hata fırlatır).
