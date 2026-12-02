`sourceEditorOf(el)`, bir öğenin içinde bulunduğu (ya da kendisi olan) `SourceEditor`'ın çalışan motorunu döndürür:
`onReady`'nin verdiği nesne; metni, seçimi, imleci ve bütün komutlarıyla. Düzenleyicinin sahibi olmayan sayfa kodu onu
böyle okur: düzenleyicinin dışındaki bir araç çubuğu, seçili kodu gönderen bir yapay zekâ paneli, imleci izleyen bir
ana hat, bir denetim betiği. SourceEditor dışındaki bir öğe için ve motor henüz yüklenirken `undefined` döner.

```tsx
import { sourceEditorOf } from "march/ui";

// odaktaki düzenleyicide seçili kod (bir yapay zekâ isteminin bağlamı)
const ed = sourceEditorOf(document.activeElement);
const sel = ed?.getSelection().ranges[0];
const selected = ed && sel && sel.anchor !== sel.head ? ed.doc.slice(Math.min(sel.anchor, sel.head), Math.max(sel.anchor, sel.head)) : "";
// imlecin satırı (1'den başlar)
const line = ed ? ed.doc.lineAt(ed.mainRange.head) + 1 : null;
```

## Ne zaman kullanılır

- Düzenleyicinin sahibi sizseniz: `onReady` (motoru bir kez verir) ya da özellikler (`goTo`, `marks`…).
- Sahibi değilseniz (AppUI'nin kod eklentisi, başka bir bileşen ya da bir test çiziyorsa): `sourceEditorOf`.

## Nasıl çalışır

Her SourceEditor, motoru yüklenince onu kendi çerçevesi (`.m-source-editor`) için kaydeder. Arama öğeden yukarı doğru
en yakın çerçeveye gider; düzenleyicinin içindeki her öğe işe yarar: metin girişi, bir satır, bir panel.
