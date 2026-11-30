`disposeUndo()` geri alma yöneticisini durdurur ve geçmişini atar. `{ undo, redo }` döndüren komutları kaydeden dinleyici
kaldırılır; sonraki `undoStack()` çağrısı boş bir yığınla başlar.

## Ne zaman kullanılır

- Testlerde, her vakaya boş bir geçmişle başlamak için.
- Bir belge ya da çalışma alanı kapanırken, adımları sonraki belgeye uygulanmasın diye.
- `limit`, `mergeMs` ya da `commands` değiştirmek için `configureUndo(...)` kullanın; o sizin için kapatır, dolayısıyla
  geçmişi de temizler.

## Nasıl çalışır

`undoStack()` uygulamanın tek geri alma geçmişini döndürür (`defineManager` ile tembel oluşturulan tek örnek). Geçmiş
depoda değil, örneğin içinde yaşar. Kapatmak, bir komutun döndürdüğü `{ undo, redo }`'yu adıma çeviren `onCommandRun`
aboneliğini kaldırır, örneği unutur (yani `past()`, `future()`, `canUndo()` ve kaydedildi işareti gider) ve `managers`
kanalında `undo:dispose` yayımlar.

`undoCommands()` ile kaydedilen komutlar (`edit.undo`, `edit.redo`) kaldırılmaz. Yığını `undoStack()` üzerinden
okudukları için kapatmadan sonra yeni, boş geçmişle çalışırlar; yeniden bir şey kaydedilene kadar `canUndo()`
`false`'tur.

## Dönüş değeri

`void`.

## Örnek

```ts
import { undoStack, undoCommands, disposeUndo } from "march/managers";

undoCommands(); // mod+z / mod+shift+z
let name = "A";
undoStack().push({ label: "Rename", undo: () => (name = "A"), redo: () => (name = "B") });

export function closeDocument(): void {
  disposeUndo(); // the next document starts with nothing to undo
}
```

## Sık yapılan hatalar

- "Kayıt noktası işaretlemek" için çağırmak. Bunun için `undoStack().markSaved()` var; kapatmak her şeyi unutturur.
- `const u = undoStack()` değerini kapatmayı aşacak şekilde tutmak. Eski nesne girişlerini korur ama artık uygulamanın
  yığını değildir.
