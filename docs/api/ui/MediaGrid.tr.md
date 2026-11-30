`MediaGrid`, bir gönderinin fotoğraflarını ve videolarını sosyal akışlardaki gibi tek bir çerçeveye yerleştirir: tek
fotoğraf kendi biçimini korur, iki fotoğraf yan yana durur, üçü bir büyük ve iki üst üste küçük olur, dördü 2×2 ızgara
oluşturur; daha fazlası varsa son kutu "+N" gösterir. Her kutu öğeyi açan bir düğmedir (ışık kutunu sen açarsın), resim
yüklenene kadar kutuyu parıldayan bir iskelet doldurur ve isteğe bağlı çift dokunma (beğenmek için) tek dokunmadan
ayırt edilir.

## Ne zaman kullanılır

- Bir gönderinin, mesajın ya da yorumun medyası: **MediaGrid**.
- Gezilecek çok sayıda fotoğraf (albüm, ürün resimleri): kayan bir ızgara ya da karusel; MediaGrid en çok dört kutu
  gösterir.
- Izgara mantığı olmayan tek bir resim: **Picture**.
- Bir kutu açıldıktan sonraki tam ekran görünüm: kendi ışık kutun ya da bir **Dialog**; MediaGrid yalnızca hangi
  sıranın açıldığını bildirir.

## Nasıl çalışır

`MediaGrid` bir kez çalışır ve `<div class="m-mgrid" role="group">` döndürür. `items` ya da `max` değişince kutular
yeniden çizilir.

- En çok `max` kutu çizilir (`2` ile `4` arası, varsayılan `4`; dışındaki değerler sınıra çekilir). Düzen sınıfı,
  gösterilen kutu sayısından gelen `m-mgrid-n1` … `m-mgrid-n4`'tür.
- Tek öğe `width` / `height`'tan gelen kendi en-boy oranını korur; bu oran 4:5 (dikey) ile 1.91:1 (geniş) arasına
  sıkıştırılır, boyut verilmezse kare olur. `shape="square"` ya da `"portrait"` 1:1 ya da 4:5'i zorlar.
- Kutudan çok öğe varsa son kutuya `"+N"` yazılı koyu bir örtü gelir (N = gizlenen öğe sayısı).
- Her kutu bir `<button>`'dır; resmi (bir **Picture**) ya da videosu `load` / `error` verene kadar bir **Skeleton**
  gösterir, sonra medya yumuşakça belirir. `poster`'ı olan video posteri gösterir; yoksa sessiz bir
  `<video preload="metadata">` ilk karesini gösterir. Video kutularının köşesinde küçük bir video işareti
  (**CornerMark**) olur.
- Dokunmalar: `onDoubleTap` yoksa tıklama hemen `onOpen(index, el)`'i çağırır. `onDoubleTap` varsa işaretçiyle yapılan
  tıklama 230 ms bekler: bu sürede aynı kutuya ikinci tıklama gelirse `onDoubleTap` çağrılır, gelmezse `onOpen` çalışır.
  Klavyeyle basma (Enter / Boşluk) her zaman hemen açar. Izgara kaldırılınca bekleyen dokunma iptal edilir.

## Prop'lar

- `items` (zorunlu) — `MediaItem[]`: `{ src, alt?, kind?: "image" | "video", poster?, width?, height? }`. Düz dizi ya
  da erişimci.
- `max` — "+N" öncesindeki kutu sayısı, `2`–`4`. Varsayılan `4`.
- `shape` — `"auto"` (varsayılan: tek fotoğraf biçimini korur), `"square"`, `"portrait"` (4:5).
- `gap` — kutular arası boşluk: `"none"`, `"thin"` (2 px, varsayılan), `"gap"` (temanın bir boşluk adımı, yuvarlak
  köşeli kutular).
- `label` — grubun erişilebilir adı. Varsayılan "N fotoğraf" (tüm öğeleri sayar).
- `tileLabel` — `(index, total, item) => string`, her kutunun erişilebilir adı. Varsayılan: öğenin `alt`'ı, ardından
  "Fotoğraf 2 / 5".
- `skeleton` — `true` (varsayılan), `false` (yer tutucu yok) ya da kendi yer tutucun için `() => node`.
- `videoMark` — `true` (varsayılan), `false` ya da `(item) => node` (köşe işaretindeki ikon).
- `more` — `true` (varsayılan "+N"), `false` ya da `(rest) => içerik`.
- `class` — köke eklenen sınıflar.

## Olaylar

- `onOpen(index, el)` — bir kutuya basıldı; `el` kutu düğmesidir (ışık kutunu ondan büyüterek açabilirsin).
- `onDoubleTap(index, el)` — bir kutuya işaretçiyle 230 ms içinde iki kez dokunuldu.

## Örnek

```tsx
import { MediaGrid, heartBurst } from "march/ui";
import type { MediaItem } from "march/ui";

function PostMedia(props: { media: MediaItem[]; open: (index: number) => void; like: () => void }) {
  return <MediaGrid items={props.media} max={4}
    onOpen={(i) => props.open(i)}
    onDoubleTap={(_i, el) => {
      props.like();
      heartBurst(el, { count: 14, radius: 48 });   // the same burst as LikeButton, on the photo
    }} />;
}
```

## Erişilebilirlik ve klavye

Kök "5 fotoğraf" adlı bir `group`'tur ("+N" arkasındakiler dahil tüm öğeler). Her kutu yerel bir düğmedir; Tab ile
ulaşılır, Enter ya da Boşluk ile basılır ve adı `alt` artı "Fotoğraf 2 / 5"ten oluşur. Adı düğme taşıdığı için içteki
resim `alt=""`'dır; video işareti ve "+N" `aria-hidden`'dır. Anlam taşıyan her resme bir `alt` ver.

## Sık yapılan hatalar

- `alt`'ı vermemek: kutular o zaman yalnızca "Fotoğraf 1 / 3" diye adlandırılır, bu da içerik hakkında bir şey
  söylemez.
- `max={1}` ya da `max={6}` beklemek: değer 2–4 arasına çekilir.
- Tek fotoğrafta `width` / `height`'ı unutmak: doğal boyutu verene kadar çerçeve karedir; uzun ve geniş fotoğraflar
  kırpılır.
- Beğeniyi `onOpen` içinde de ayıklamaya çalışmak: `onDoubleTap` verildiğinde çift dokunma `onOpen`'ı çağırmaz,
  ayıklamaya gerek yoktur.
