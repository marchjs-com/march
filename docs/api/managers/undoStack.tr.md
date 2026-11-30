`undoStack()` uygulamanın geri al / yinele geçmişini döndürür. Kullanıcının yaptığını, onu nasıl geri alacağınla birlikte
kaydedersin; yığın sana `undo()`, `redo()` ve düğmeler için reaktif etiketler ("Geri al: Yeniden adlandır") verir. İlk
çağrıda oluşturulur ve tüm uygulamayla paylaşılır; bu yüzden bir araç çubuğu, bir menü ve bir klavye kısayolu aynı geçmişi
sürer.

## Ne zaman kullanılır

- Her düzenleme arayüzünde: yeniden adlandırma, satır silme, kart taşıma, yapıştırma.
- Kendi özel geçmişi olan bir düzenleyici için (bir diyalog içindeki metin editörü) adımları uygulamanınkilerle
  karışmasın diye `undoHistory()` ile ayrı bir yığın al.
- Araç çubuğu, menü ve Ctrl/Cmd+Z bağlantısını hazır almak için ayrıca `undoCommands()` çağır.

## Nasıl çalışır

Yığın iki liste tutar, `past` ve `future`; adımlar `{ label, undo, redo?, merge? }` biçimindedir. Yeni adım kaydetmek
`future`'ı boşaltır. `undo()` en yeni adımı `future`'a taşır ve onun `undo` fonksiyonunu bekler; `redo()` tersini yapar;
ikisi de `true` ile çözülür, yapılacak bir şey yoksa `false`. Bir adım tekrar oynatılırken `push` çağrıları yok sayılır;
durumu değiştiren bir geri alma kendini kaydedemez. `limit` (varsayılan 100) aşılınca en eski adımlar düşer.

Kaydetme yolları:

- `push({ label, undo, redo })`: değişikliği zaten yaptın; onu geri alma ve tekrarlama yolunu kaydet.
- `run(label, apply, revert, merge?)`: `apply()`'ı şimdi çalıştırır, kaydeder (`apply` yinelemedir) ve sonucunu döndürür.
- `transaction(label, fn)`: `fn` içindeki her push tek adım olur; geri alma ters sırada, yineleme sırayla çalıştırır.
  İç içe işlemler dıştakine katılır.
- Komutlar: `commands: true` ile (varsayılan) `run()`'ı `{ undo, redo? }` döndüren kayıtlı bir komut, başlığıyla etiketlenip
  otomatik kaydedilir.
- Birleştirme: aynı `merge` anahtarlı girdiler `mergeMs` (varsayılan 1000) içinde art arda gelirse ilk `undo`'yu koruyan,
  son `redo` ve etiketi alan tek adım olur; yazma için istenen budur. Kaydedilmiş noktadaki adıma birleştirme yapılmaz.

Okuma: `canUndo()`, `canRedo()`, `past()` (etiketler, en yeni önde), `future()` (etiketler, sıradaki önde). `markSaved()`
geçerli noktayı hatırlar, geçmiş oraya dönünce `atSaved()` `true` olur; "kaydedilmemiş" göstergesi için kullan. `clear()`
her şeyi boşaltır. Olaylar `managers` kanalında: `undo:push`, `undo`, `redo`, `saved`, `clear`.

## Örnek

```tsx
import { undoStack, undoCommands } from "march/managers";
import { Button } from "march/ui";

let $rows = ["Alpha", "Beta"];

function Rows() {
  const u = undoStack();
  undoCommands(); // registers mod+z / mod+shift+z for menus and the palette

  const remove = (i: number): void => {
    const row = $rows[i];
    u.run(`Delete ${row}`, () => { $rows = $rows.filter((_, j) => j !== i); }, () => { $rows = [...$rows.slice(0, i), row, ...$rows.slice(i)]; });
  };
  const rename = (text: string): void => {
    const old = $rows[0];
    $rows = [text, ...$rows.slice(1)];
    // Typing: pushes within one second with the same key merge into one step
    u.push({ label: "Rename", merge: "rename", undo: () => { $rows = [old, ...$rows.slice(1)]; }, redo: () => { $rows = [text, ...$rows.slice(1)]; } });
  };

  return (
    <div>
      <Button on:click={() => remove(0)}>Delete first</Button>
      <Button disabled={() => !u.canUndo()} on:click={() => u.undo()}>
        {() => (u.past()[0] ? `Undo: ${u.past()[0]}` : "Undo")}
      </Button>
    </div>
  );
}
```

## Sık yapılan hatalar

- Bayat değerleri yakalayan bir adım kaydetmek: geri almanın ihtiyaç duyduğu şeyi (eski değer, indeks) durumu değiştirmeden
  önce yakala.
- `redo`'yu unutmak: onsuz adım geri alınabilir ama yineleme onun için bir şey yapmaz.
- Bir `undo` ya da `redo` geri çağrısı içinden push yapmak: bilerek yok sayılır; orada durumu doğrudan ayarla.
- Kaydedilmiş adıma yazma birleştirmesi beklemek: birleştirilmez, böylece kaydedilmiş nokta erişilebilir kalır.
