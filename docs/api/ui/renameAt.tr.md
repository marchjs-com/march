`renameAt(root, path, to)`, bir JSON değerinin içindeki bir nesne anahtarını yeniden adlandırır ve yeni değeri döndürür.
Yeniden adlandırılan anahtar kardeşleri arasındaki yerini korur; anahtar sırası görünür olduğunda (yapılandırma dosyası, form
tanımı) bu önemlidir. Girdisini değiştirmez. `TreeEditor`, bir anahtara çift tıklayıp başka ad yazdığında bunu çağırır.

## Ne zaman kullanılır

- Bir JSON sinyalindeki nesne alanını, nesnenin düzenini bozmadan yeniden adlandırmak.
- Kendi anahtar düzenleyicini yazmak. Önce çakışmayı denetle (aşağıya bak); `TreeEditor` bunu yapar ve satırı yakıp söndürür.
- Dizi öğeleri için değil (adları değil indeksleri vardır) ve değer değiştirmek için değil (`updateAt`).

## Parametreler

- `root` — JSON değeri (değiştirilmez).
- `p` — yeniden adlandırılacak anahtarın yolu; son adım eski anahtar, öncesi onu tutan nesneye götürür.
- `to` — yeni anahtar.

## Dönüş değeri

Üst nesnesi, anahtar aynı yerde değiştirilerek yeniden kurulmuş yeni bir kök; değere dokunulmaz.

## Örnek

```tsx
import { renameAt } from "march/ui";

let $form = { title: "Hi", body: "…", tags: [] as string[] };

$form = renameAt($form, ["title"], "heading") as typeof $form;
// { heading: "Hi", body: "…", tags: [] }: still first

const exists = (obj: object, key: string) => key in obj;
if (!exists($form, "body2")) $form = renameAt($form, ["body"], "body2") as typeof $form;
```

## Sık yapılan hatalar

- Zaten var olan bir anahtara yeniden adlandırmak: iki girdi aynı anahtarı ister, sonuncusu kazanır ve bir değer sessizce
  kaybolur. Çağırmadan önce `to in parent` denetle.
- Dizi öğesinde kullanmak: dizi, dize anahtarlı bir nesneye dönüşür. Yalnız nesne anahtarlarını yeniden adlandır.
- Aynı ada ya da boş ada yeniden adlandırmak: doğrulanmaz; kendi kodunda koru (`TreeEditor` ikisini de yok sayar).
