`parseIconRef(ref)`, bir ikon referansını paket kimliği ve ikon adı olarak ikiye böler: `"lucide:user"` →
`["lucide", "user"]`; öneksiz `"user"` → `["march", "user"]` (March seti). `icon()`, `loadIcon()` ve `<Icon name>`'in
arkasındaki küçük kuraldır; ikon adlarını okuyan araçlar (seçici, doğrulayıcı, üretici) aynısını kullansın diye dışa
aktarılır.

## Ne zaman kullanılır

- `"paket:ad"` kabul eden ve iki parçayı da isteyen seçici ya da form.
- Doğrulayıcı: `iconPack(parseIconRef(ref)[0])` paketin var olup olmadığını söyler.
- İkon çizmek ya da yüklemek için doğrudan **icon** / **loadIcon** çağır; onlar senin için ayrıştırır.

## Nasıl çalışır

İlk `:`'ı bulur. İki nokta yoksa paket `"march"`, tüm metin addır. Varsa öncesi pakettir, sonrasının tümü addır; sonraki
iki nokta adın içinde kalır (`"a:b:c"` → `["a", "b:c"]`). Paketin kayıtlı olduğunu ya da ikonun var olduğunu denetlemez;
kırpmaz ve büyük/küçük harfi değiştirmez.

## Parametreler

- `ref` — ikon referansı.

## Dönüş değeri

İki metinli `[paket, ad]` demeti.

## Örnek

```ts
import { parseIconRef, iconPack } from "march/icons/packs";

parseIconRef("lucide:user");        // ["lucide", "user"]
parseIconRef("chevron-down");       // ["march", "chevron-down"]
parseIconRef("tabler:chart-bar");   // ["tabler", "chart-bar"]
parseIconRef(":user");              // ["", "user"] (an empty pack id)

// is the pack of a typed reference installed?
const [pack, name] = parseIconRef("phosphor:heart");
console.log(name, iconPack(pack) ? "installed" : "pack not registered");
```

## Sık yapılan hatalar

- Doğrulama beklemek: `"nope:zzz"` gibi bir referans sorunsuz ayrışır.
- `"march:user"` ile `"user"`'ı farklı ikonlar sanmak: aynı ikondur.
- `undefined` vermek: metin ister (boş değeri `icon()` senin için karşılar).
