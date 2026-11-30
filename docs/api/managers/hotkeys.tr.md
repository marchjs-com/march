`hotkeys`, uygulamanın klavye kısayollarının yaşadığı yerdir. Bir tuş birleşimini bir fonksiyona bağlarsınız (`mod+k`
aramayı açar, `g h` ana sayfaya gider), bağlamaları yalnızca uygulamanın belirli yerlerinde (bir editör, bir harita)
etkin olan kapsamlara ayırırsınız ve yardım ekranı için açıklaması olan her kısayolun reaktif listesini okursunuz. Tuşları
tüm belgede izler; öğelere dinleyici eklemeniz gerekmez.

## Ne zaman kullanılır

- Uygulama genelindeki ve tek bir ekrana ait kısayollar: `hotkeys.bind(...)`.
- Menülerde ve komut paletinde de görünmesi, yetki denetimi ya da geri alma içermesi gereken bir kısayol: bunun yerine
  `shortcut`'lı bir `command` tanımlayın; o da bu yöneticiyi kullanır.
- Yalnızca odaktaki bir bileşene etki eden tuş (listede ok tuşları): o öğede `on:keydown` işleyin ya da `focus.roving`
  kullanın.

## Nasıl çalışır

`hotkeys`, ilk kullanımda oluşturulan tek bir örneğe yönlendiren ince bir nesnedir; `document` üzerinde tek bir
`keydown` dinleyicisi vardır.

- **Birleşimler.** `"mod+s"`, `"shift+?"`, `"alt+enter"`: değiştiriciler `+` ile birleşir; `mod` Apple cihazlarda ⌘,
  diğerlerinde Ctrl'dür. **Dizi** boşlukla ayrılmış birleşimlerdir: `"g h"`. Sonraki tuş `sequenceTimeout` (varsayılan
  1000 ms) içinde gelmezse dizi düşer; `pending()` o ana kadar yazılanı gösterir.
- **Hangi bağlama çalışır.** Aynı tuşlar için en yeni bağlama kazanır. `"g"` ve `"g h"` birlikte varsa `g` bekler: süre
  içinde başka tuş gelmezse kısa olan çalışır.
- **Yazma ve modallar.** Odak bir input, textarea, select ya da düzenlenebilir öğedeyken `inInputs: true` olmayan
  bağlamalar atlanır. Bir modal katman (diyalog, çekmece, palet) açıkken yalnızca `modal: true` olan bağlamalar çalışır.
  IME bileşimi ve zaten `defaultPrevented` olan olaylar yok sayılır.
- **Kapsamlar.** `scope: "editor"` olan bağlama yalnızca `hotkeys.enter("editor")` etkinken çalışır; kapsamsız
  bağlamalar geneldir. `enter(name, { exclusive: true })` en üst kapsam olduğu sürece genel olanları duraklatır.
- **Temizlik.** `bind` ve `enter`, kendilerini geri alan fonksiyonu döndürür; bir bileşen içinde bu, bileşen kalkınca
  kendiliğinden olur.

## API

- `bind(combo, fn, opts?)` → `unbind`. Seçenekler: `description`, `group` (metin ya da çeviri için fonksiyon), `scope`,
  `inInputs`, `modal`, `when(e)`, `preventDefault` (varsayılan true).
- `enter(scope, { exclusive? })` → `leave`. `scopes()` girilmiş olanları listeler.
- `list()` — açıklaması olan bağlamalar, `{ combo, label, description, group, scope, active }` biçiminde; `active`
  şimdi çalışıp çalışmayacağını söyler.
- `pending()`, `pause()`, `resume()`, `paused()`, `trigger(combo)` (bir bağlamayı basılmış gibi çalıştırır; çalışıp
  çalışmadığını döndürür).

## Örnek

```tsx
import { hotkeys } from "march/managers";
import { navigate } from "march/router";

export function Notes() {
  // bound while this component is mounted, removed when it unmounts
  hotkeys.bind("mod+s", saveNote, { description: "Save note", group: "Notes", inInputs: true });
  hotkeys.bind("g n", () => navigate("/notes"), { description: "Go to notes", group: "Navigation" });

  // "n" works only while the "notes" scope is entered (left automatically with the component)
  hotkeys.enter("notes");
  hotkeys.bind("n", newNote, { scope: "notes", description: "New note" });

  return <NoteList />;
}

// a help list
export const shortcutList = () => hotkeys.list().map((h) => `${h.label}: ${h.description}`);
```

## Sık yapılan hatalar

- Yazma durumuna bakmadan düz bir harf bağlamak: varsayılan olarak input içinde atlanır, bu çoğu zaman doğrudur;
  `inInputs: true`'yu yalnızca `mod+s` gibi birleşimler için ekleyin.
- Farklı bileşenlerde aynı tuşlara iki bağlama: en yenisi sessizce kazanır. Kapsam kullanın.
- Açık bir diyalog altında kısayolların çalışmasını beklemek: çalışması gerekenlere `modal: true` verin.
