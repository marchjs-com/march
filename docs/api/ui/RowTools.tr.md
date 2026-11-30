`RowTools`, kişinin düzenleyebildiği bir listede satırın sonundaki küçük düğme kümesidir: bir sürükleme tutamağı, Move
up, Move down ve Remove. Listenin sahibi değildir; araçları çizer, satırın `index`'ini ve listenin `count`'unu
söylersen ilk ve son satırda okları kapatır ve senin işleyicilerini çağırır. `onReorder` ile düz bir liste için
sürükleyerek sıralamanın tamamını da yürütebilir. ListEditor, KeyValueEditor ve RecordListEditor satırlarında onu
kullanır; sen de kendi düzenlenebilir listeni kurarken kullanırsın (çalma listesi parçaları, menü öğeleri, bir form
oluşturucudaki alanlar).

## Ne zaman kullanılır

- Satırları taşınabilen ya da kaldırılabilen kendi listen: her satırın sonunda **RowTools**.
- Metin, anahtar / değer çifti ya da kayıt listesi: **ListEditor**, **KeyValueEditor**, **RecordListEditor** onu zaten
  içerir.
- Bir etiketteki tek kaldırma düğmesi: `onRemove`'lu **Chip**.
- Çok sayıda satır eyleminden oluşan menü (yeniden adlandır, çoğalt, arşivle): **Dropdown** ya da **ContextMenu**.

## Nasıl çalışır

RowTools bir kez çalışır ve `role="group"` ("Row tools") olan bir `span` döndürür. Tutamak dışındaki her araç, adı
`aria-label` ve ipucu olan bir `IconButton`'dır.

- `actions` araçları ve sıralarını seçer. Varsayılan up, down, remove'dur; `onReorder` ile drag, up, down, remove olur.
  Adlardan oluşan bir metin de çalışır (`"drag up down"`); bilinmeyen adlar atlanır.
- `index` ve `count` (sayı ya da erişimci) araçları kapatır: ilk satırda "up", son satırda "down", ikiden az satır
  varken tutamak. `disabled` tüm araçları ya da bazılarını kapatır (`{ remove: () => n <= 1 }`). İş yapamayan araç
  gizlenmez, devre dışı kalır; düğmeler işaretçinin altında kaymaz.
- Bir araca tıklamak `onUp` / `onDown` / `onRemove`'u, ardından `onAction(name)`'i çağırır.
- **Sürükleme.** Tutamak işaretçi, dokunma ve kalem içindir ve ekran okuyuculardan gizlidir. `onReorder(from, to)` ile
  RowTools kendi satırını (en yakın `[data-m-row]`, yoksa `li`) kardeşleri arasında bulur, işaretçinin altında kaldırır,
  aradaki satırları bir satır yüksekliği kadar kaydırır ve bırakınca `onReorder`'ı bir kez çağırır; Escape vazgeçer ve
  hiçbir şey çağrılmaz. Bunun yerine `onGrab(e)` verirsen `pointerdown` sana gelir ve sürüklemeyi kendin yürütürsün
  (satır düzenleyicileri, sürüklerken yeni sırayı verilerinde göstermek için böyle yapar).

## Prop'lar

- `actions` — `("drag" | "up" | "down" | "remove")[]` ya da adlardan oluşan bir metin.
- `onUp`, `onDown`, `onRemove` — her araç için `() => void`.
- `onAction` — `(action) => void`, tüm araçlar için tek işleyici; özel olandan sonra çağrılır.
- `onReorder` — `(from, to) => void`, düz bir listeyi sürükleyerek sıralar.
- `onGrab` — `(e: PointerEvent) => void`, sürüklemeyi tutamaktan kendin başlatırsın.
- `index`, `count` — satırın sırası ve listenin uzunluğu (sayı ya da erişimci).
- `disabled` — `boolean`, erişimci ya da `{ drag?, up?, down?, remove? }`.
- `labels` — `{ drag, up, down, remove, group }`: adlar ve ipuçları (varsayılanlar "Drag to reorder", "Move up", "Move
  down", "Remove", "Row tools"; çevrilir).
- `icons` — `{ drag, up, down, remove }`: her biri ikon, metin, düğüm ya da `() => node` (düğüm her satır için
  kopyalanır).
- `size` — IconButton boyutu (`"xs"`, `"sm"`, `"md"`, `"lg"`).
- `danger` — kaldırma aracı tehlike renginde.
- `class` — gruba. Renk `m:color`'dan gelir.

## Olaylar

Tıklamada (ya da Enter / Boşlukta) `onUp`, `onDown`, `onRemove` ve `onAction(action)`; tamamlanan her sürüklemede bir
kez `onReorder(from, to)`; tutamağın `pointerdown`'ında `onGrab(e)`.

## Örnek

```tsx
import { RowTools } from "march/ui";
import { For } from "march";

function Playlist() {
  let $tracks = ["Intro", "Morning light", "Long road", "Outro"];
  const move = (from: number, to: number) => {
    const next = [...$tracks];
    const [t] = next.splice(from, 1);
    next.splice(to, 0, t!);
    $tracks = next;
  };
  return <ol class="playlist">
    <For each={$tracks}>{(track, i) =>
      <li data-m-row>
        <span>{track()}</span>
        {/* name the row so "Remove" is not ambiguous for screen readers */}
        <RowTools index={i} count={() => $tracks.length} danger
          labels={{ remove: () => `Remove ${track()}` }}
          onUp={() => move(i(), i() - 1)} onDown={() => move(i(), i() + 1)}
          onRemove={() => { $tracks = $tracks.filter((_, k) => k !== i()); }}
          onReorder={(from, to) => move(from, to)} />
      </li>}
    </For>
  </ol>;
}
```

## Erişilebilirlik ve klavye

Araçlar "Row tools" adlı bir `group` içindedir; her biri adı `aria-label` ve ipucu olan, Tab ile ulaşılan, Enter ya da
Boşluk ile basılan bir düğmedir. Satırlar çoğu zaman birbirine benzer; satırı `labels` içinde adlandır ("Remove
Morning light"). Sürükleme tutamağı odaklanamaz ve yardımcı teknolojilerden gizlidir: klavyeyle sıralamanın yolu Move
up / Move down'dur; tutamak varken onları `actions`'ta tut.

## Sık yapılan hatalar

- `index` ve `count` vermemek: oklar uçlarda hiç kapanmaz.
- Yalnız tutamağı göstermek (`actions="drag"`): klavye ve ekran okuyucu kullanıcıları sıralayamaz.
- Aynı etiketli (ya da `data-m-row`'lu) kardeş olmayan satırlarda `onReorder` kullanmak: RowTools listeyi bulamaz.
- Sırayı bir kez yakalayıp (`const n = i()`, satır oluşurken) `onRemove`'da `n`'yi kullanmak: bir taşımadan sonra satır
  yanlış öğeyi kaldırır; işleyicinin içinde `i()`'yi oku.
