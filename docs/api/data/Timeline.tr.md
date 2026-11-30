`Timeline`, olayları sırayla, alt alta ve dikey bir çizgiyle birbirine bağlı gösterir: bir siparişin geçmişi
("Verildi", "Ödendi", "Kargoya verildi"), bir etkinlik günlüğü, sürüm notları, bir arızanın adımları. Her girdinin bir
zamanı, başlığı, gövdesi ve renkli bir noktası (ya da noktanın içinde bir ikonu) olabilir. Bileşen gerçek tarihleri
okuyucunun diline göre biçimler, serbest metni ("Bugün 09:12") olduğu gibi bırakır.

## Ne zaman kullanılır

- Sırayla olmuş (ya da olacak) ve yukarıdan aşağı okunan şeyler: **Timeline**.
- Kullanıcının şu an içinden geçtiği bir sürecin adımları (geçerli adımıyla): **Steps** / **Stepper**.
- Başlangıç ve bitiş tarihi olan işler, takvim ekseninde: **Gantt**.
- Sonsuz kaydırmalı, çok ögeli canlı akış: **Feed** ya da **VirtualList**.

## Nasıl çalışır

`Timeline` bir kez çalışır ve bir `<ol class="m-timeline">` döndürür. Girdiler canlı bir bloktur: `items` (sinyal ya da
erişimci) değişince tüm girdiler yeniden çizilir. Bir girdinin içinde `time` ve `title` erişimci olabilir ve kendi
başlarına güncellenir.

- Her girdi bir `<li class="m-tl-item">`'dir: bağlantı çizgisi (`.m-tl-line`; bu girdiden bir sonrakine inen ayrı bir
  öge, sonuncudan sonra yok), nokta ve zamanı, başlığı, gövdeyi taşıyan ana sütun.
- Nokta, `tone` (`primary`, `info`, `success`, `warn`, `danger`; diğerleri nötr) ya da `color` (bir tema renk
  belirteci; `tone`'a üstün gelir) ile renklenen içi boş bir `StatusDot`'tur. `icon` noktanın içine çizilir. Girdi kendi
  biçimlemen için ayrıca `m-tl-<tone>` sınıfı alır.
- Zaman bir `<time>` ögesidir. `Date`, sayı ya da ISO tarih metni (`YYYY-MM-DD` ile başlayan) `datetime` pipe'ıyla
  (geçerli dilde kısa tarih ve saat) biçimlenir ve makinece okunur bir `datetime` özniteliği alır. 10¹¹'den küçük
  sayılar epoch saniye, büyükleri milisaniye sayılır. Başka her metin serbest metindir ve verildiği gibi gösterilir.
- `body` bir düğüm, metin ya da girdi çizilirken gövdeyi kurmak için çağrılan parametresiz bir fonksiyondur.

## Prop'lar

- `items` — girdiler: `{ time?, title?, body?, tone?, color?, icon?, class? }` nesnelerinden dizi, sinyal ya da
  erişimci. `null` boş liste çizer.
  - `time` — `Date`, epoch saniye / ms, ISO metni ya da serbest metin; erişimci olabilir.
  - `title` — metin ya da düğüm; erişimci olabilir.
  - `body` — başlığın altındaki ayrıntı: metin, düğüm ya da `() => node`.
  - `tone` — nokta renk ailesi. `color` — nokta için tema renk belirteci; `tone`'a üstün gelir.
  - `icon` — noktanın içinde `march/icons`'tan bir ikon (ya da düğüm).
  - `class` — bu girdinin `<li>`'sine ek sınıf (`is-current` gibi kendin biçimlediğin bir durum).
- `dot` — `true` (varsayılan) StatusDot, `false` nokta yok ya da `(item, index) => node` kendi işaretin (adım numarası,
  avatar).
- `line` — bağlantı çizgisi. Varsayılan `true`; `false` kaldırır.
- `formatTime` — `(value) => node`: her `time` değeri için kendi metnin (göreli zaman, sabit bir biçim). Yerleşik
  biçimlemenin tamamen yerine geçer.
- `class` — `<ol>`'ye eklenen sınıflar.

## Örnek

```tsx
import { Timeline } from "march/data";
import { check, truck } from "march/icons";
import { applyPipe } from "march";

type OrderEvent = { at: number; label: string; note?: string; kind: "info" | "success" | "warn" };

function OrderHistory(props: { events: OrderEvent[] }) {
  return <Timeline
    items={props.events.map((e) => ({
      time: e.at,                       // epoch ms: formatted for the reader's locale
      title: e.label,
      body: e.note,
      tone: e.kind,
      icon: e.kind === "success" ? check : e.label === "Kargoda" ? truck : undefined,
    }))}
  />;
}

// numbered steps instead of dots, no line, relative times ("3 hours ago")
<Timeline line={false} dot={(_item, i) => <b>{i + 1}</b>} formatTime={(v) => applyPipe("relative", v)}
  items={[{ time: Date.now() - 3 * 3600_000, title: "Talep açıldı" }, { time: Date.now(), title: "Yanıtlandı" }]} />
```

## Erişilebilirlik ve klavye

Liste bir `<ol>`'dir; ekran okuyucu onu öge sayısıyla birlikte sıralı liste olarak duyurur. Noktalar ve çizgi süstür
(`aria-hidden`). Tarihler ISO değerli `<time datetime="…">` ögeleridir. Gövdelerde bağlantı ya da düğme yoksa
odaklanacak bir şey yoktur. Anlamı yalnızca renge bırakma: yalnızca kırmızı nokta değil, başlığa "Ödeme başarısız" yaz.
Çizgi mantıksal özellikler kullanır; sağdan sola yazında sağda durur.

## Sık yapılan hatalar

- Serbest metin olarak yazılmış tarihin biçimlenmesini beklemek: yalnız ISO metinler (`"2026-01-05T09:12"`) tarih sayılır;
  `"Jan 5, 2026"` da `"Step 1"` ya da `"2026"` gibi yazıldığı haliyle gösterilir. `Date`, epoch sayısı ya da ISO metni ver, ya
  da kendi `formatTime`'ını yaz.
- Milisaniye yerine epoch saniye vermek ya da tersi: 10¹¹'den küçük sayılar saniye sayılır.
- `body` fonksiyonunda sinyal okuyup yalnızca o gövdenin güncellenmesini beklemek: fonksiyon tüm liste çizilirken
  çağrılır; canlı değeri gövdenin içinde JSX olarak yaz (`body: <span>{$status}</span>`).
- `tone="danger"`'ın girdinin tamamını yeniden biçimlemesini beklemek: yalnızca noktayı renklendirir (CSS'in için
  `m-tl-danger` de ekler).
- Sıralama: bileşen senin sıranı korur. `items`'ı vermeden önce yeniden eskiye ya da eskiden yeniye sırala.
