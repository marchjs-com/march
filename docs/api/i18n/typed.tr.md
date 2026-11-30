`typed<typeof en>()`, İngilizce kataloğuna göre TypeScript'in denetlediği bir çeviri fonksiyonu verir: yalnızca var olan
anahtarlar kabul edilir ve verdiğin değerler iletinin geçirdiği her değişkeni kapsamak zorundadır. Anahtardaki yazım
hatası ya da unutulan bir `{n}`, çalışma zamanında boş metin yerine derleme hatası olur. Çalışma zamanında bildiğin
`t(key, vars)`'tır; güvenlik tamamen tiplerdedir.

## Ne zaman kullanılır

- İletileri tipli bir nesnede (genelde kaynak dilde) tutuyor, tamamlama ve denetim istiyorsun: **typed**.
- Etiketli şablonlarla yazılan anahtarsız kod (``t`Hello ${x}` ``): denetlenecek anahtar yok, gerekmez.
- Küçük uygulamalarda ya da prototipte düz `t("key", vars)` yeterlidir.

## Nasıl çalışır

`typed<M>()` tip argümanı olarak bir katalogun şeklini alır (`M extends Record<string, string>`) ve `(key, ...args)`
fonksiyonu döndürür. `key`, `keyof M`'den biri olmalıdır. O anahtardaki iletinin tipi `VarsOf` ile çözülür: her
`{name}` ve `{name, plural, …}` okunur (iç içe dallar dahil) ve değişken adları kümesi çıkarılır. Küme boşsa fonksiyon
ikinci argüman almaz; değilse hepsini içeren `{ name: unknown, … }` ister. Katalogun tam metinleri taşıması için
`as const` ile tanımla, böylece ileti metinleri sabit tip olarak kalır; dönen fonksiyon `t(key, args[0] ?? {})`
çağırır; yani reaktiflik ve yedek davranışı `t` ile aynıdır.

## Parametreler

- tip argümanı `M` — katalog tipi, `as const` bir nesnenin `typeof en`'i.
- Çalışma zamanı parametresi yok; dönen fonksiyon `(key, vars?)` alır.

## Dönüş değeri

`(key, ...args) => string` fonksiyonu. JSX ya da etki içinde `t` gibi dil değişince yeniden çalışır.

## Örnek

```ts
import { messages, typed, setLocale } from "march/i18n";

const en = {
  "greet": "Hello, {name}!",
  "cart.items": "{n, plural, =0 {Empty} one {# item} other {# items}}",
  "close": "Close",
} as const;

messages("en", en);
const tt = typed<typeof en>();

tt("close");                          // ok: no variables
tt("greet", { name: "Ada" });         // ok
tt("cart.items", { n: 3 });           // ok
// tt("greet");                       // error: variables required
// tt("clos");                        // error: unknown key
```

## Sık yapılan hatalar

- `as const`'ı atlamak: her ileti düz `string` olur, değişken bulunmaz ve çağrı argüman istemez.
- Öbür dillerin de denetlenmesini beklemek: yalnızca tip olarak verdiğin katalog denetlenir; diğerlerini
  `Record<keyof typeof en, string>` olarak kendin tiple.
- `typed`'ın iletileri kaydetmesini beklemek; kaydetmez, `messages()` ya da `loadLocale()` kullan.
