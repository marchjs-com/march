`Kanban`, içinde kartlar olan sütunlardan ("Yapılacak", "Sürüyor", "Bitti") oluşan bir pano çizer ve kullanıcının bir
kartı sürükleyerek ya da klavyeyle başka sütuna taşımasını sağlar. Her sütunun başında renkli bir nokta, başlığı ve
kart sayısı durur. Pano kartı kendisi taşımaz: hangi kartın nereye gittiğini `onMove` ile sana bildirir, sen veriyi
güncellersin, pano yeni sütunları çizer. Böylece doğru bilgi tek yerde kalır (senin sinyalin, senin sunucun).

## Ne zaman kullanılır

- Aşamalardan geçen işler (görevler, destek talepleri, işe alım süreci, siparişler): **Kanban**.
- Kullanıcının sıralayıp eklediği ve sildiği tek bir metin listesi: pano değil **ListEditor**.
- Aşama başına sayıların salt okunur özeti: bir **BarList** ya da bir sıra **StatTile** daha hafiftir.
- Zaman sırasındaki olaylar: **Timeline**.

## Nasıl çalışır

`Kanban` bir kez çalışır. Sütunlar `columns`'tan tek bir canlı blok içinde çizilir: `columns` bir sinyal ya da erişimci
ise ve değişirse, bütün pano yeni diziden yeniden çizilir. Sütunun içindeki hiçbir şey ayrıca izlenmez; yani değişiklik
eski diziyi değiştirmek değil, yeni bir `columns` değeri (yeni `items` dizileriyle yeni bir dizi) vermektir.

- Her sütun bir `<section data-col="<id>">` olarak çizilir: başında bir `PanelHeader` (nokta · başlık · sayı), altında
  kartlar. Kart bir `<article tabindex="0" data-key="<anahtar>">`'dır; içeriği `card(item)`'dan gelir.
- `card` verilmezse kart ögenin `title`'ını, yoksa `label`'ını, o da yoksa ögenin metne çevrilmiş hâlini gösterir.
  `itemKey` verilmezse anahtar ögenin `id`'sidir (yoksa ögenin metni). Anahtar `data-key`'e yazılır ve klavyeyle
  taşınan karta odağı geri vermek için kullanılır.
- Sürükleme HTML5 sürükle-bırak değil, March'ın drag davranışıdır. Fare ya da kalemle sürükleme hemen başlar; dokunmatik
  ekranda uzun basış (250 ms) başlatır, böylece parmakla pano yine kaydırılabilir. Sürüklerken kartın bir kopyası
  işaretçiyi izler, asıl kart soluklaşır (`is-dragging`) ve işaretçinin altındaki sütun işaretlenir (`is-over`). Escape
  iptal eder. Başka bir sütuna bırakmak `onMove(item, fromId, toId)`'yi çağırır; aynı sütuna ya da pano dışına bırakmak
  hiçbir şey yapmaz.
- Odaklı kartta Alt+← / Alt+→, `onMove`'u soldaki / sağdaki sütunla çağırır (ilk sütundan önce ya da sondan sonra bir
  şey olmaz). Sen yeniden çizdikten sonra odak taşınan karta döner.
- Sürükleme dinleyicileri bileşenin sahibine bağlıdır; pano sayfadan kalkınca temizlenir.
- Pano, en az 15rem genişliğinde sütunlardan oluşan bir CSS ızgarasıdır; dar ekranda sütunları sıkıştırmak yerine
  yana kayar.

## Prop'lar

- `columns` — pano: `{ id, title, tone?, color?, items }` nesnelerinden oluşan dizi, sinyal ya da erişimci. `id`,
  `onMove`'un bildirdiği metindir; `title` metin ya da düğümdür (metin başlık bölümü `aria-label` ile de adlandırır);
  `items` sütunun öge dizisidir.
  - `tone` — noktanın renk ailesi: `"primary"`, `"info"`, `"success"`, `"warn"` (başka değerlerde nötr nokta).
  - `color` — herhangi bir tema renk belirteci (`"brand-orange"`, `"cat-3"`…); `tone`'a üstün gelir.
- `card` — `(item) => node`: kartın içeriği. Varsayılan: `title`, yoksa `label`, yoksa ögenin metni.
- `itemKey` — `(item) => string`: öge başına kalıcı anahtar. Varsayılan: `item.id`.
- `onMove` — `(item, from, to) => void`: bir kart başka sütuna bırakıldı ya da Alt+ok ile taşındı. `from` ve `to`
  sütun kimlikleridir.
- `dot` — `true` (varsayılan) her başlığın önüne bir StatusDot koyar, `false` kaldırır, `(column) => node` oraya kendi
  işaretini çizer.
- `count` — `true` (varsayılan) kart sayısını bir Badge içinde gösterir, `false` gizler, `(column) => node` Badge'e kendi
  içeriğini koyar (devam eden iş sınırı için `"3 / 5"`).
- `animate` — `true` (varsayılan): kartlar belirirken büyüyerek gelir. `false` bunu kapatır (`is-still` sınıfı).
- `class` — panoya eklenen sınıflar.

## Olaylar

Tek olay `onMove(item, from, to)`'dur. Sütunları onun içinde güncelle; hiçbir şey yapmazsan kart yerinde kalır. Bir
taşımayı reddetmek için (dolu sütun, eksik yetki) güncellememek yeterlidir.

## Örnek

```tsx
import { Kanban } from "march/data";

type Task = { id: string; title: string; owner: string };
type Column = { id: string; title: string; tone?: string; items: Task[] };

function SprintBoard() {
  let $board: Column[] = [
    { id: "todo", title: "Yapılacak", tone: "info", items: [{ id: "t1", title: "Giriş formu", owner: "Ada" }] },
    { id: "doing", title: "Sürüyor", tone: "warn", items: [] },
    { id: "done", title: "Bitti", tone: "success", items: [] },
  ];
  // the board only reports the move: build new arrays so the board redraws
  const move = (task: Task, from: string, to: string) => {
    if (to === "doing" && $board.find((c) => c.id === "doing")!.items.length >= 3) return; // WIP limit
    $board = $board.map((c) =>
      c.id === from ? { ...c, items: c.items.filter((t) => t.id !== task.id) }
      : c.id === to ? { ...c, items: [...c.items, task] }
      : c);
  };
  return <Kanban
    columns={$board}
    itemKey={(t) => t.id}
    card={(t) => <div><strong>{t.title}</strong><p>{t.owner}</p></div>}
    count={(col) => (col.id === "doing" ? `${col.items.length} / 3` : String(col.items.length))}
    onMove={move}
  />;
}
```

## Erişilebilirlik ve klavye

Her sütun, başlığıyla adlandırılmış bir `<section>`'dır (başlık metinse). Kartlara Tab ile odaklanılır; Alt+← ve
Alt+→ odaklı kartı komşu sütuna taşır, böylece pano işaretçi olmadan da kullanılır. Sürükleme kopyası odak almaz.
Escape sürüklemeyi iptal eder. `card` içine anlamlı metin koy (yalnızca ikon değil); ekran okuyucu kart için o metni
okur.

## Sık yapılan hatalar

- Panonun kartı taşımasını beklemek: yalnızca `onMove`'u çağırır. `onMove` içinde güncelleme yoksa hiçbir şey değişmez.
- Dizileri yerinde değiştirmek (`col.items.push(task)`): pano bunu görmez. Yeni bir `columns` değeri ata.
- Sütunları sonradan elle değiştirdiğin düz bir dizi olarak vermek: panonun yeniden çizmesi için sinyal
  (`columns={$board}`) ya da erişimci ver.
- Aynı sütun kimliğini iki kez kullanmak: `onMove` ve bırakma hedefi bu kimliklere dayanır.
- Kartın içine düğmeler koyup dokunmatikte uzun basış sırasında tıklanmalarını beklemek: uzun basış sürüklemeyi
  başlatır; kart üzerindeki eylemleri az ve büyük tut.
