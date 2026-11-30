`undoKeys(e, stack)` bir düzenleyicide geri almanın klavye yarısıdır: `keydown` işleyicinden çağırırsın; insanların bastığı
üç tuşu tanır, uyan adımı geri alma yığınında çalıştırır ve olayı ele alıp almadığını söyler. Her düzenleyicinin aynı üç
karşılaştırmayı yazmasını (ve ⌘ ile Ctrl'i karıştırmasını) önler.

## Ne zaman kullanılır

- Kendi odağı ve kendi geçmişi olan özel bir düzenleyici (tuval, ağaç, zengin metin): onun `onKeyDown`'ında `undoKeys`.
- Bütün uygulama tek geçmişi paylaşıyor ve araç çubuğu düğmeleri, menü öğeleri ile kısayollar birlikte isteniyorsa:
  `march/managers`'tan **undoCommands()** hepsini sayfa genelinde kaydeder; `undoKeys` gerekmez.
- Yalnız araç çubuğunda bir düğme çifti: **UndoRedo** bileşeni.
- Tek bir rastgele tuş: **matches**.

## Nasıl çalışır

Birincil değiştirici Ctrl ya da ⌘'dir (`isMod`); Alt basılı olmamalıdır. Buna göre olayın tuşu karar verir:

- `mod+Z` geri alır.
- `mod+Shift+Z` yineler.
- `mod+Y` yineler (Shift olmadan).

Bunlardan biri için `e.preventDefault()` çağırır (tarayıcının kendi metin geri almasının da çalışmaması için),
`stack.undo()` ya da `stack.redo()` çağırır (sonucu beklenmez) ve `true` döndürür. Başka her tuşta hiçbir şey yapmaz ve
`false` döndürür. Saf bir fonksiyondur: kayıt yok, temizlenecek bir şey yok.

## Parametreler

- `e` — işleyicindeki `KeyboardEvent`.
- `stack` — bir `UndoTarget`: `undo()` ve `redo()` olan herhangi bir nesne; `march/managers`'tan `undoStack()` ya da
  `undoHistory()` gibi. `null` ya da `undefined` verilebilir: tuşlar yine tanınır ve engellenir ama hiçbir şey çalışmaz
  (yığın henüz oluşmadıysa işe yarar).

## Dönüş değeri

Tuş geri alma ya da yineleme ise `true` (olay zaten engellenmiştir), değilse `false`.

## Örnek

```tsx
import { undoHistory } from "march/managers";
import { undoKeys } from "march/ui";

function Board() {
  // a private history for this board, separate from the app's
  const history = undoHistory();
  let $cards: string[] = [];

  const onKeyDown = (e: KeyboardEvent) => {
    // mod+Z, mod+Shift+Z and mod+Y are handled here
    if (undoKeys(e, history)) return;
    if (e.key === "Enter") {
      const added = "Card " + ($cards.length + 1);
      history.run("Add card", () => { $cards = [...$cards, added]; }, () => { $cards = $cards.slice(0, -1); });
    }
  };

  return <div tabIndex={0} onKeyDown={onKeyDown}>{$cards.join(", ")}</div>;
}
```

## Sık yapılan hatalar

- Hiç odak almayan bir öğeye bağlamak: `keydown` yalnız odaktaki öğeye ve atalarına ulaşır.
- Tuşları hem `undoKeys` hem `undoCommands()` ile iki kez ele almak: tek geri alma iki adım geri götürür.
- Önce `stack.canUndo()` bakıp çağrıyı atlamak: tarayıcının kendi geri almasını durdurmak için `undoKeys` çalışmalıdır;
  yığının `undo()`'su geçmiş boşken zaten bir şey yapmaz.
