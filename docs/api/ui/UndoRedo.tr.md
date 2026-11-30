`UndoRedo`, bir düzenleyicinin araç çubuğundaki ↶ / ↷ düğme çiftidir. Onu bir geri alma geçmişine bağlarsın, gerisini
kendisi yapar: geri alınacak ya da yinelenecek bir şey yokken düğme devre dışı kalır, erişilebilir adı hangi adımı
etkileyeceğini söyler ("Undo: Rename"), ipucu da platforma göre yazılmış klavye kısayolunu ekler ("Undo: Rename
(Ctrl+Z)", macOS'ta ⌘Z). İki düğme "History" adlı bir grupta durur. Her metin, ikon, boyut, hangi düğmelerin görüneceği
ve kısayol metni değiştirilebilir.

## Ne zaman kullanılır

- Geri alma geçmişi tutan bir düzenleyici, form oluşturucu ya da tuval: araç çubuğunda **UndoRedo**.
- Tek bir yıkıcı işten (silinen bir satır) sonra tek bir "Geri al": kalıcı bir çift yerine başarı bildiriminin geri
  al düğmesi (`undo`'lu bir `action()`) daha uygundur.
- Her genişliğe sığması gereken daha büyük bir araç çubuğu: geri al / yinele **komutlarını** (`march/managers/undo`'nun
  `undoCommands()`'ı) bir `OverflowToolbar`'a koy.

## Nasıl çalışır

`UndoRedo` bir kez çalışır ve `actions`'taki her girdi için bir `IconButton` içeren (varsayılan önce undo, sonra redo)
bir `<span role="group" class="m-undo-redo">` döndürür. Onu beslemenin iki yolu vardır:

- **`history`**: `canUndo()`, `canRedo()`, `undo()`, `redo()` ve isteğe bağlı `past()` / `future()` (adım etiketleri,
  en yenisi önce) taşıyan herhangi bir nesne. `march/managers/undo`'daki uygulama geneli `undoStack()` ve yerel
  `undoHistory()` tam bu biçimdedir ve yöntemleri reaktiftir; düğmeler geçmişi kendiliğinden izler.
- **dört prop**: `canUndo`, `canRedo` (boolean ya da erişimci) ve `onUndo`, `onRedo` (işleyiciler); kendi geçmişini
  tutan bir düzenleyici için.

İkisini karıştırabilirsin: bir prop, `history`'nin karşılık gelen parçasının önüne geçer. Her düğme için:

- **devre dışı**: `disabled` doğruysa ya da `canUndo` / `canRedo` (veya geçmişinki) yanlışsa;
- **basılınca** verildiyse `onUndo` / `onRedo`, değilse `history.undo()` / `history.redo()` çalışır;
- **ad**, etiket ("Undo", "Redo", çevrilir; ya da `labels`'taki seninki) artı ": " ve adım adıdır; adım adı verildiyse
  `steps`'ten, verilmediyse `history.past()` / `history.future()`'ın ilk girdisinden gelir. `steps={false}` onu hiç
  eklemez;
- **ipucu** (`title`), ad artı parantez içinde kısayoldur: varsayılan `mod+z` ve `mod+shift+z`, platforma göre Ctrl / ⌘
  olarak gösterilir.

Bileşen kısayolu yalnızca **gösterir**. Tuşları bağlamak düzenleyicinin işidir (`march/ui`'daki `undoKeys()` mod+Z,
mod+Shift+Z ve mod+Y'yi tek çağrıda ele alır; ya da bir `keydown` işleyicisi veya `key()` kullan).

## Prop'lar

- `history` — bir geri alma geçmişi: `{ canUndo, canRedo, undo, redo, past?, future? }`.
- `canUndo`, `canRedo` — her adımın mümkün olup olmadığı (boolean ya da erişimci). Varsayılan: `history`'den.
- `onUndo`, `onRedo` — işleyiciler. Varsayılan: `history.undo` / `history.redo`.
- `actions` — hangi düğmeler, bu sırayla: `["undo", "redo"]` (varsayılan), `["undo"]`, `["redo", "undo"]`…
- `labels` — `{ undo?, redo?, group? }`: kendi adların (metin ya da erişimci). Varsayılanlar "Undo", "Redo", "History"
  (çevrilir).
- `steps` — `{ undo?, redo? }`: etiketten sonra gösterilecek adım adları (metin ya da erişimci; `null` hiçbirini
  göstermez) ya da adım adlarını hiç göstermemek için `false`.
- `shortcuts` — `true` (varsayılan: `mod+z`, `mod+shift+z`), `false` (ipucunda kısayol yok) ya da kendi tuş
  birleşimlerinle `{ undo?, redo? }`.
- `icons` — `{ undo?, redo? }`: kendi ikonların. Varsayılan: geri al / yinele okları (sağdan sola metinde aynalanır).
- `size` — `"xs"`, `"sm"`, `"md"` ya da `"lg"` (IconButton boyutları; varsayılan IconButton'un `md`'si). Reaktif.
- `disabled` — `true` iki düğmeyi de kapatır; ör. yalnız okunur bir düzenleyici.
- `partClass` — `{ undo?, redo? }`: bir düğmeye ek sınıf; kendi sınıf adlarıyla biçimlendiren bir ev sahibi için.
- `class` — gruba eklenen sınıflar. `m:color` ikonları boyar.

## Örnek

```tsx
import { For } from "march";
import { UndoRedo, Button, key } from "march/ui";
import { undoHistory } from "march/managers/undo";

function TaskBoard(props: { initial: string[] }) {
  let $tasks = props.initial;
  const history = undoHistory();
  const remove = (name: string) => {
    const before = $tasks;
    // do it now and record it: the step label shows as "Undo: Remove task"
    history.run("Remove task", () => { $tasks = $tasks.filter((t) => t !== name); }, () => { $tasks = before; });
  };
  // the component only shows the shortcuts; the board binds them
  key("mod+z", () => history.undo());
  key("mod+shift+z", () => history.redo());
  return <section class="board">
    <div class="bar"><UndoRedo history={history} size="sm" /></div>
    <ul>
      <For each={$tasks}>{(t) => <li>{t()} <Button variant="link" on:click={() => remove(t())}>Remove</Button></li>}</For>
    </ul>
  </section>;
}
```

## Erişilebilirlik ve klavye

Çift, "History" (ya da `labels.group`) adlı bir `role="group"`'tur. Her düğme, adımı da içeren bir erişilebilir adı
olan ("Undo: Rename") yerel bir IconButton'dır; ipucu kısayolu ekler. Yapacak işi olmayan düğme gizlenmez, devre dışı
kalır; düzen zıplamaz, kullanıcı denetimlerin yerini öğrenir. Tab, Enter ve Space her düğmedeki gibi çalışır.

## Sık yapılan hatalar

- İpucu gösteriyor diye Ctrl+Z'nin çalışmasını beklemek: tuşları düzenleyicide bağla.
- Düz kodda `canUndo={history.canUndo()}` vermek: bu tek seferlik bir değerdir. `history`'yi ya da bir erişimci ver.
- `canUndo` olmadan `onUndo` vermek: `history` yokken `canUndo` bilinmez ve düğme devre dışı kalır.
