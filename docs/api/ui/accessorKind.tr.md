`accessorKind(value)`, hata ayıklayıcının sakladığı bir değerin **sinyal** mi yoksa **türetilmiş değer** (computed) mi
olduğunu söyler. `"signal"`, `"computed"` ya da `null` döndürür. Bir `DebugSession`'dan gelen değerleri gösteren kodlar
için küçük bir yardımcıdır; örneğin kendi Kapsam (Scope) ya da İzlenenler (Watch) panelini yazıyorsan.

## Ne zaman kullanılır

Kaydedilmiş bir adımın değerlerini (`session.current()?.scopes`, `session.watchValue(id)`) çizerken sinyali sıradan bir
fonksiyondan ayrı göstermek istediğinde kullan. Yerleşik `Debugger` paneli bunu `ƒ anonymous()` yerine `signal → 3`
yazmak için kullanır.

Normal uygulama kodunda gerekmez. Canlı bir sinyali okumak için onu çağırman yeterlidir (`$count` ya da `count()`);
bu yardımcı yalnızca hata ayıklayıcının yaptığı *saklanmış kopyalar* içindir.

## Nasıl çalışır

Bir adım kaydedilirken kapsamdaki değerler kopyalanır. Sinyal ya da computed düz bir nesne gibi kopyalanamaz; bu yüzden o
adımdaki değerini döndüren ve gizli bir işaret taşıyan küçük bir erişimciye çevrilir. `accessorKind` bu işareti okur:

- `"signal"`: asıl değerin `set`'i vardı; kopyanın da canlı sinyale yazan bir `set`'i bulunur.
- `"computed"`: salt okunur, türetilmiş değer.
- `null`: başka her şey (sıradan fonksiyon, nesne, sayı). Hata ayıklayıcının kaydetmediği bir fonksiyon, kodunda sinyal
  olsa bile `null` döner.

## Parametreler

- `v` (`unknown`): herhangi bir değer. Fonksiyon olmayanlar hemen `null` döner.

## Dönüş değeri

`string | null`: `"signal"`, `"computed"` ya da `null`.

## Örnek

```tsx
import { accessorKind, type DebugSession } from "march/ui";

// Show one scope value as a short label in a custom panel.
function label(session: DebugSession, name: string): string {
  const value = session.scope()[name];
  const kind = accessorKind(value);
  // The accessor returns the value the signal had at the step shown.
  return kind ? `${kind} → ${JSON.stringify((value as () => unknown)())}` : String(value);
}
```

## Sık yapılan hatalar

- Kendi kodundaki canlı bir sinyali verip `"signal"` beklemek: işareti yalnızca bir hata ayıklama oturumunun kopyaladığı
  değerler taşır; canlı sinyal `null` verir.
- Saklanmış erişimciyi "arayüzü güncellemek" için çağırmak: o adımın eski değerini döndürür. `.set`'i yalnızca canlı
  sinyali gerçekten değiştirmek istediğinde kullan.
