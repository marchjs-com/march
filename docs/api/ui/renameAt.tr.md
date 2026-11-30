`renameAt(root, path, to)`, bir JSON değerinin içindeki bir nesne anahtarını yeniden adlandırır ve yeni değeri döndürür.
Yeniden adlandırılan anahtar kardeşleri arasındaki yerini korur; anahtar sırası görünür olduğunda (yapılandırma dosyası, form
tanımı) bu önemlidir. Girdisini değiştirmez. `TreeEditor`, bir anahtara çift tıklayıp başka ad yazdığında bunu çağırır.

## Ne zaman kullanılır

- Bir JSON sinyalindeki nesne alanını, nesnenin düzenini bozmadan yeniden adlandırmak.
- Kendi anahtar düzenleyicini yazmak. Zaten alınmış bir anahtar hiçbir şeyi değiştirmez; uygulanmadığını anlamak için sonucu girdiyle karşılaştır (`TreeEditor` bunu yapar ve satırı yakıp söndürür).
- Dizi öğeleri için değil (adları değil indeksleri vardır; çağrı hiçbir şeyi değiştirmez) ve değer değiştirmek için değil (`updateAt`).

## Parametreler

- `root` — JSON değeri (değiştirilmez).
- `p` — yeniden adlandırılacak anahtarın yolu; son adım eski anahtar, öncesi onu tutan nesneye götürür.
- `to` — yeni anahtar.

## Dönüş değeri

Üst nesnesi, anahtar aynı yerde değiştirilerek yeniden kurulmuş yeni bir kök; değere dokunulmaz. `to` o nesnede zaten bir
anahtarsa ya da üst öğe bir diziyse hiçbir şey yeniden adlandırılmaz ve üst öğe olduğu gibi döner.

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

- Zaten var olan bir anahtara yeniden adlandırmanın onu değiştireceğini beklemek: çağrı nesneyi olduğu gibi bırakır, yani
  değer kaybolmaz ama hiçbir şey de değişmez. Boş bir ad seç (`freeKey`) ya da önce diğer anahtarı sil.
- Dizi öğesinde kullanmak: dizilerin adı değil indeksi vardır, dizi değişmeden döner. Yalnız nesne anahtarlarını yeniden adlandır.
- Boş ada yeniden adlandırmak: doğrulanmaz; kendi kodunda koru (`TreeEditor` yok sayar).
