`pointer(path)` bir yolu JSON Pointer dizesine (RFC 6901) çevirir: `["users", 0, "name"]` olur `"/users/0/name"`. Yol, bir
JSON belgesinin içindeki tek bir değere götüren anahtar ve indeks listesidir; pointer aynı adresin tek dize olarak
yazılmış halidir. `TreeEditor` bunu satırın kimliği olarak kullanır (`data-ptr` özniteliği, açık/kapalı durumunun anahtarı,
hatanın hedefi); `validateJson` hatalarının taşıdığı `path`'i de ona verebilirsin.

## Ne zaman kullanılır

- JSON değerindeki bir yer için kararlı, karşılaştırılabilir bir dize gerekiyor: "hangi satırlar açık" haritasının anahtarı,
  konuma göre hata `Map`'i, element kimliği.
- Bir konumu kişiye göstermek istiyorsun (`/items/2/price`).
- Bir yoldaki değeri okumak ya da değiştirmek için `getAt` / `updateAt`; sorunları listelemek için `validateJson`.

## Parametreler

- `p` — bir `JsonPath`: dizeler (nesne anahtarları) ve sayılar (dizi indeksleri) dizisi. Boş dizi belgenin köküdür.

## Dönüş değeri

Her adım için bir `/anahtar` parçasından oluşan dize. Anahtarın içindeki `~`, `~0`; `/` ise `~1` yazılır; böylece eğik çizgi
içeren anahtarlar belirsizlik yaratmaz. Sayılar rakam olarak yazılır. Kök yol boş dize `""` verir (`"/"` değil).

## Örnek

```ts
import { pointer, validateJson } from "march/ui";

pointer([]);                          // ""
pointer(["users", 0, "name"]);        // "/users/0/name"
pointer(["a/b", "c~d"]);              // "/a~1b/c~0d"

// Group validation errors by location
const errors = validateJson({ age: -1 }, { properties: { age: { minimum: 0 } } });
const byPlace = new Map(errors.map((e) => [pointer(e.path), e.message]));
byPlace.get("/age"); // "At least 0"
```

## Sık yapılan hatalar

- Kök için `"/"` beklemek: kök `""`'dir. RFC 6901'de `"/"`, kökün `""` anahtarı demektir.
- Pointer'ı elle `join("/")` ile kurmak: `/` ya da `~` içeren anahtarlar bozulur; `pointer`'ı çağır.
- `0` ile `"0"`'ı ayırt etmeyi beklemek: ikisi de `/0` verir.
