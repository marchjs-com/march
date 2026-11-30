`compile(spec)`, bir maskeyi tarif edebilen her şeyi gerçek bir `Mask` nesnesine çevirir. `TextInput mask`,
`use:mask`, `formatMask`, `unmask` ve `maskInfo` bunu çağırır; hepsi aynı girdileri kabul eder: desen metni, sabit
karakter ve RegExp dizisi, hazır bir maske, `{ mask, ...options }` nesnesi ya da ham değerin işlevi (dinamik maske).

## Ne zaman kullanılır

Uygulama kodunda neredeyse hiç; spec'i bileşene ya da yardımcıya verin, o derler. Maske nesnesinin kendisini istiyorsanız
(`mask.hint`, `mask.kind` okumak ya da `format`'ı çok kez çağırmak) ya da bir spec'i erkenden denemek için çağırın.

## Nasıl çalışır

- Maske nesnesi (`format` ve `insert` içeren her şey) olduğu gibi döner.
- İşlev `dynamic(fn)` olur. Metin ya da dizi `pattern(spec)` olur. `{ mask, ...opts }` nesnesi `pattern(mask, opts)` olur.
- Sonuçlar spec'e göre önbelleğe alınır: aynı metin, dizi ya da nesne bir kez derlenir. Çizim işlevinde yazılan satır içi
  nesneler (`{ mask: "99", overwrite: true }`) her seferinde yeni nesnedir, her seferinde derlenir; böyle spec'leri
  sabitte tutun. Önbellek 200 kaydı aşınca boşaltılır.

## Parametreler

- `spec` — bir `MaskSpec`.

## Dönüş değeri

Bir `Mask` (`kind`, `format`, `parse`, `insert`, isteğe bağlı `check`, `toValue`, `hint`, `inputmode`…).

## Örnek

```ts
import { compile, pattern } from "march/mask";

const a = compile("(999) 999 99 99");
const b = compile("(999) 999 99 99");
a === b;                              // true: cached by the pattern text
compile(a) === a;                     // a built mask is returned as it is
compile({ mask: "AA-9999", overwrite: true }).kind;   // "pattern"
compile((raw) => (raw.startsWith("4") ? "9999 9999 9999 9999" : "9999 999999 99999")).kind; // "dynamic"

a.format("5551234567").text;          // "(555) 123 45 67"
```

## Sık yapılan hatalar

- `{ mask: …, tokens: … }`'ı her çizimde satır içinde derletmek: sabit geçirin.
- Düz metnin düzenli ifade olduğunu sanmak: metin bir desendir (`9`, `a`, `A`, `*`).
