`moveCursor(input)`, liste ya da ızgaranın klavye gezintisinde tek bir soruyu yanıtlar: "imleç `index` numaralı öğede,
kullanıcı `key` tuşuna bastı, sıradaki öğe hangisi?" Saf bir fonksiyondur: DOM yok, sinyal yok, yan etki yok. Tuşu,
geçerli indeksi ve koleksiyonun boyutunu verirsiniz; yeni indeksi, tuş bir gezinti tuşu değilse `null` döndürür.
`listNav()`, DataGrid, TreeView, seçiciler ve komut paleti bunu kullanır; böylece tuşları aynı davranır.

## Ne zaman kullanılır

- Oklarla taşınan "geçerli öğesi" (indeks) olan kendi liste, ızgara ya da galeriniz: **moveCursor()**.
- Metin alanının altında `aria-activedescendant` ile gösterilen seçenekler, hazır bir keydown işleyicisiyle: **listNav()**.
- Düğmeler arasında gerçek odağı taşımak: `rovingFocus()`.

## Nasıl çalışır

Girdi tek bir nesnedir:

- `key` — `KeyboardEvent.key`; `index` — geçerli öğe (aralığa sıkıştırılır); `count` — öğe sayısı.
- `columns` — satıra sarılan ızgarada satır başına öğe. 1 (varsayılan) düz dikey listedir.
- `page` — PageUp / PageDown için öğe (ızgarada satır) sayısı. Varsayılan 10.
- `ctrl` — Ctrl / Cmd basılıysa true: Home ve End tüm koleksiyonun ilk ve son öğesine gider.
- `rtl` — sağdan sola: ızgarada ArrowLeft ve ArrowRight yer değiştirir.

Sonuçlar her zaman `0 … count − 1` aralığına sıkıştırılır ve başa sarmaz:

- ArrowDown / ArrowUp: bir satır aşağı / yukarı (`index ± columns`).
- ArrowRight / ArrowLeft: satır boyunca bir öğe, ama yalnız ızgarada (`columns > 1`); düz listede `null` döner; tuş
  başka iş için (örneğin imleci taşımak) serbest kalır.
- Home / End: geçerli satırın başı / sonu; `ctrl` ile ya da düz listede tüm koleksiyonun başı / sonu.
- PageDown / PageUp: `page` satır aşağı / yukarı.
- Başka tuş ya da `count <= 0`: `null`.

## Örnek

```ts
import { moveCursor } from "march/behaviors/list-nav";

// a gallery with 4 thumbnails per row and 30 items
const next = (key: string, index: number, ctrl = false) =>
  moveCursor({ key, index, count: 30, columns: 4, page: 3, ctrl });

next("ArrowRight", 5);        // 6
next("ArrowDown", 5);         // 9   (one row down)
next("ArrowDown", 29);        // 29  (clamped: never wraps)
next("Home", 6);              // 4   (start of its row)
next("Home", 6, true);        // 0   (Ctrl: start of the collection)
next("a", 6);                 // null (not a navigation key)
```

## Sık yapılan hatalar

- `null`'ı "yerinde kal" saymak: "bu benim tuşum değil" demektir; olaya dokunmayın ki tarayıcı ya da başka işleyici alsın.
- Başa sarmayı beklemek: sıkıştırır; döngüyü `listNav()` ekler.
- `columns` olarak piksel genişliği vermek: satır başına öğe sayısıdır.
