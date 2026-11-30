`undoManager`, geri alma yöneticisinin kendisinin tutamacıdır: `undoStack()`, `configureUndo()` ve `disposeUndo()`'nun
arkasındaki tembel oluşturulan tekil nesne. Sana geçmişi değil, yaşam döngüsünü ve seçenekleri verir.

## Ne zaman kullanılır

- Seçenekleri değiştirmek: `undoManager.configure({ limit: 500, mergeMs: 600 })`.
- Kaydın başlayıp başlamadığını sormak: ilk `undoStack()` ya da `undoCommands()` çağrısına dek `alive()` `false`'tur.
- Yeniden başlatmayı izlemesi gereken kod: `get()` bir sürüm sinyalini okur.
- Adım kaydetmek ya da geri almak için `undoStack()` kullan.

## Nasıl çalışır

Yönetici bir ayar (varsayılanlar `limit: 100`, `mergeMs: 1000`, `commands: true`) ve en fazla bir canlı yığın tutar. İlk
`get()`'te yığını kurar; `commands` doğruysa komut çalışmalarına abone olur: sonucunda `undo` fonksiyonu olan bir komut
adım olur (sonucun `label`'ı ya da komutun başlığıyla etiketlenir). Yerleşik `edit.undo` ve `edit.redo` komutları
atlanır; böylece geri alma kendini kaydedemez. `configure(kısmi)` seçenekleri birleştirir ve canlı yığını kapatır;
**bu, kaydedilmiş geçmişi de siler**, sonraki `get()` boş başlar. `dispose()` komut aboneliğini kaldırır ve yığını unutur.
Olaylar: `undo:start`, `undo:dispose`.

## Dönüş değeri

`{ name: "undo", get(), alive(), configure(kısmi), config(), dispose() }`.

## Örnek

```ts
import { undoManager, undoStack } from "march/managers";

// Do this at startup, before anything is recorded
undoManager.configure({ limit: 250, mergeMs: 700 });

// Stop turning command results into steps; push manually instead
undoManager.configure({ commands: false });

console.log(undoManager.alive());        // false until undoStack() is called
undoStack().push({ label: "Move", undo: () => {}, redo: () => {} });
console.log(undoManager.alive());        // true
```

## Sık yapılan hatalar

- Kullanıcının geçmişi varken `configure()` çağırmak: geçmiş kaybolur. Başlangıçta ayarla.
- `commands: false`'un `edit.undo` / `edit.redo`'yu kaldıracağını sanmak: yalnız komutların otomatik kaydedilmesini durdurur.
