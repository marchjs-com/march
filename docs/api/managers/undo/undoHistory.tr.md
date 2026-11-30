`undoHistory()` tek bir şeye ait ayrı bir geri al / yinele geçmişi oluşturur: bir metin editörü, bir çizim alanı, bir
form tasarımcısı gibi. Uygulama genelindeki `UndoManager`'ın çalıştığı motorun aynısıdır; ama komut kayıt defterine ve
yöneticiler kanalına bağlı değildir, bu yüzden içine koyduğun şey uygulamanın genel geri alınışında görünmez.

## Ne zaman kullanılır

- Yalnızca kendi değişikliklerini geri alan bir bileşen (uygulamanın geri kalanının kendi geçmişi varken tek bir
  editörde Ctrl+Z): **`undoHistory()`**.
- Komutların, menülerin ve araç çubuğunun paylaştığı uygulama geneli "Geri al": bunun yerine **UndoManager**
  (`march/managers` içindeki `undo`) kullan.

## Nasıl çalışır

**Adımlar** eklersin: `{ label, undo, redo?, merge? }`. Her adım `past` listesinde durur; `undo()` en yeni adımın
`undo` işlevini çalıştırıp adımı `future`'a taşır; `redo()` adımı geri taşır ve `redo` işlevini çalıştırır. Yeni bir
adım eklemek `future`'ı temizler (yeni bir düzenleme yineleme dalını bitirir).

- **Birleştirme.** Aynı `merge` anahtarıyla, birbirinden en fazla `mergeMs` aralıkla eklenen adımlar tek adıma iner;
  on tuş vuruşu tek bir geri almadır. Birleşen adım ilk `undo`'yu korur, en yeni etiketi ve `redo`'yu alır. Kayıtlı
  nokta olan adıma hiçbir adım birleştirilmez.
- **İşlemler (transaction).** `transaction(label, fn)`, `fn` içindeki tüm eklemeleri tek adım yapar (ters sırayla
  geri alınır). İçiçe işlem dıştakinin parçası olur.
- **Kayıtlı nokta.** `markSaved()` dosyanın kaydedildiği yeri hatırlar; geçmiş o noktaya döndüğünde `atSaved()` true
  olur, "değişti" göstergesi tam olarak buna ihtiyaç duyar.
- **Yeniden oynatma sessizdir.** Bir `undo` / `redo` işlevi çalışırken eklemeler yok sayılır; durumu değiştiren bir
  geri alma kendini yeniden kaydetmez. `undo()` ve `redo()` bir promise döndürür (işlevler async olabilir); yapacak
  bir şey yoksa `false` ile çözülür.
- `past` ve `future` etiketleri (en yeni önce) tutan erişimcilerdir; `canUndo()` / `canRedo()` reaktiftir, araç çubuğu
  bunlara bağlanabilir.

## Parametreler

`undoHistory(config?)` kısmi bir yapılandırma alır:

- `limit` — tutulan adım sayısı; en eskisi atılır. Varsayılan `100`.
- `mergeMs` — aynı `merge` anahtarlı adımlar için birleştirme penceresi (milisaniye). Varsayılan `1000`.
- `commands` — yalnızca uygulama geneli yönetici için anlamlıdır; burada `false`'tur ve etkisi yoktur.

## Dönüş değeri

Bir `UndoStack`: `push`, `run`, `transaction`, `undo`, `redo`, `canUndo`, `canRedo`, `past`, `future`, `markSaved`,
`atSaved`, `clear`, `dispose`. `run(label, apply, revert, merge?)`, `apply`'ı hemen çalıştırır ve `revert`'i geri alma
olarak kaydeder; `clear()` iki listeyi ve kayıtlı noktayı boşaltır; `dispose()` ayrı bir geçmişte bir şey yapmaz.

## Örnek

```tsx
import { undoHistory } from "march/managers/undo";

function Notes() {
  let $text = "";
  const history = undoHistory({ mergeMs: 800 });

  const setText = (next: string) => {
    const prev = $text;
    $text = next;
    // Typing within 800 ms merges into one step: undo goes back to the text before the first keystroke
    history.push({ label: "Typing", merge: "typing", undo: () => { $text = prev; }, redo: () => { $text = next; } });
  };

  return (
    <div>
      <textarea value={$text} on:input={(e) => setText((e.target as HTMLTextAreaElement).value)} />
      <button disabled={!history.canUndo()} on:click={() => history.undo()}>Undo</button>
      <button disabled={!history.canRedo()} on:click={() => history.redo()}>Redo</button>
    </div>
  );
}
```

## Sık yapılan hatalar

- `redo` vermeden adım eklemek: geri alma çalışır, ama o adım için yineleme hiçbir şey yapmaz. `redo` ver (ya da
  `run` kullan).
- Birleşen adımların yalnızca ilk `undo`'yu koruduğunu unutmak: o işlev, yukarıdaki `prev` gibi, tüm serinin
  başındaki durumu geri yüklemelidir.
- Geçmişin diğer geçmişlere ulaşmasını beklemek: bilerek yalıtılmıştır; paylaşılan geçmiş için `UndoManager` kullan.
