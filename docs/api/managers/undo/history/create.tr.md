`create()` geri alma yığınının motorunun kendisini kurar: geçmiş ve gelecek adımların listesi, birleştirme penceresi,
işlemler (transaction) ve kayıtlı nokta. İç bir yapı taşıdır: uygulama geneli `UndoManager` onu kendi yapılandırmasıyla
ve olayları yöneticiler kanalına ileten bir `pub` işleviyle çağırır.

## Ne zaman kullanılır

Uygulama kodunda çağırmazsın. Tek bir bileşene ait geçmiş için **`undoHistory()`** (`march/managers/undo`), uygulama
geneli için **UndoManager** kullan. `create`, bir yönetici sarmalayıcısı tam bir `UndoConfig` ve kendi olay yayıncısını
verebilsin diye dışa açılmıştır.

## Nasıl çalışır

`create(cfg, pub?)` bir `UndoStack` döndürür (her yöntemin ne yaptığı için `undoHistory` sayfasına bak).
`undoHistory`'den farkı, hiçbir şeyin varsayılanlanmamasıdır: tüm `UndoConfig`'i, yani `{ limit, mergeMs, commands }`
değerlerini vermelisin. `undoHistory` aslında `create({ limit: 100, mergeMs: 1000, commands: false, ...config })`
çağrısıdır ve olay yayıncısı yoktur.

`pub(type, detail?)` geri çağrısı her değişiklikten sonra `"push"`, `"undo"`, `"redo"`, `"saved"`, `"clear"`
değerlerinden biriyle çağrılır; `push`, `undo` ve `redo` `{ label }` taşır. Varsayılan yayıncı hiçbir şey yapmaz.
`commands` bayrağını motorun kendisi okumaz; yönetici sarmalayıcısı, `run()` işlevi `{ undo }` döndüren komutların
kaydedilip kaydedilmeyeceğine bununla karar verir.

## Parametreler

- `cfg` — `UndoConfig`: `limit` (tutulan adım), `mergeMs` (birleştirme penceresi), `commands` (komutları kaydet).
- `pub` — isteğe bağlı olay geri çağrısı, varsayılan boş işlev.

## Dönüş değeri

Bir `UndoStack`. `past` / `future` erişimcileri, `canUndo()` ve `atSaved()` reaktiftir.

## Örnek

```ts
import { create } from "march/managers/undo/history";

// Wire the engine to your own event sink (the UndoManager does this with its channel)
const events: string[] = [];
const stack = create({ limit: 50, mergeMs: 500, commands: false }, (type) => events.push(type));

let value = 0;
stack.run("Increment", () => ++value, () => --value);
await stack.undo();
console.log(value, events); // 0, ["push", "undo"]
```

## Sık yapılan hatalar

- Kısmi yapılandırma vermek: `undoHistory`'nin aksine `create`'in varsayılanı yoktur; eksik `limit` ya da `mergeMs`
  `undefined` olur ve kırpma ile birleştirmeyi bozar.
- Bileşen geçmişi için `create` kullanmak: varsayılanları ve doğru `commands` bayrağını taşıyan `undoHistory`'yi seç.
