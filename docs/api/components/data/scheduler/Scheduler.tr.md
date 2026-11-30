`Scheduler`, ay, hafta ve gün görünümleri olan bir etkinlik takvimidir. Kullanıcı etkinliği sürükleyerek taşır (hafta ve gün
görünümünde saat `step` dakikaya yaslanır; sütunlar arası sürüklemek günü değiştirir), kenarını sürükleyerek süresini
değiştirir, boş bir aralık üzerinde sürükleyerek yenisini oluşturur. Tarihle ilgili her şey dili izler: ay ve gün adları,
haftanın ilk günü, 12 ya da 24 saatlik düzen ve okuma yönü. Zamanda çakışan etkinlikler sütun genişliğini paylaşır; tüm gün
ve çok günlü etkinlikler kendi şeridinde çubuk olarak durur.

## Ne zaman kullanılır

- Belirli saatlerdeki, sürüklenerek yeniden planlanan randevu, toplantı ve rezervasyonlar: **Scheduler**.
- Başlangıç ve bitiş tarihleri, bağımlılıkları ve ilerlemesi olan işler: **Gantt**.
- Sürükleme gerektirmeyen, tarihli olayların düz listesi: **Timeline**.
- Formda tek bir tarih ya da aralık seçmek: tarih girdisi ya da **Calendar**.

## Nasıl çalışır

`Scheduler` bir kez çalışır ve etkinliklerin kendi kopyasını tutar. `events`'i sinyal ya da getter olarak verirsen
(`events={$events}`) kopya onu izler; kullanıcı bir etkinliği sürükleyip boyutlandırınca önce kopya değişir (takvim sonucu
hemen gösterir), sonra `onChange` neyi kaydetmen gerektiğini söyler. `view` ve `date` için de aynısı geçerlidir: dışarıdan
yönetmek için sinyal ver, kullanıcının değişikliklerini duymak için `onView` ve `onDate` kullan.

- **Etkinlikler.** `{ id, title, start, end, allDay?, color?, location?, data? }`. Saatli etkinliklerde `start` ve `end`
  yerel saat olarak `"YYYY-MM-DDTHH:mm"` biçimindedir ve `end` dışlayıcıdır. Tüm gün etkinliklerde (`allDay: true`) ikisi de
  tarihtir (`"YYYY-MM-DD"`) ve `end` son gündür, dahildir. `color` bir tema renk belirtecidir, `data` sana ait her şey
  olabilir.
- **Görünümler.** `view` `"month"`, `"week"` (varsayılan) ya da `"day"`'dir. `date` görünümdeki gündür (varsayılan bugün).
  Araç çubuğunda önceki / bugün / sonraki düğmeleri, bir başlık ve bir görünüm seçici vardır; `views` seçenekleri sınırlar
  (`false` ya da tek görünüm seçiciyi gizler), `todayButton={false}` "Bugün"ü kaldırır, `toolbar={false}` çubuğun tamamını
  kaldırır; böylece `view` ve `date` ile kendi gezinmeni kurabilirsin. Ay görünümünde hafta başına en çok üç çubuk şeridi
  çizilir; bir günün kalanı, gün görünümünü açan "+N daha" düğmesine dönüşür.
- **Zaman ızgarası.** `hourHeight` (varsayılan 48 px) dikey ölçeği, `height` (varsayılan 600 px) kaydırma yüksekliğini,
  `startHour` (varsayılan 8) ilk görünür alana kaydırılan saati belirler; bugün görünümdeyse ızgara bunun yerine şimdiki
  saate kayar. `nowLine` (varsayılan `true`) şimdiki saatte bir çizgi çeker, `weekends={false}` hafta görünümünde cumartesi
  ve pazarı gizler.
- **Düzenleme.** `editable` ile (varsayılan `true`) etkinlikler taşınıp boyutlandırılabilir. `step` (varsayılan 15) dakika
  cinsinden yaslamadır. `onChange(event, { start, end, allDay })` her değişiklikten sonra çağrılır. Oluşturmak için
  `onCreate(range)` gerekir: hafta ve gün görünümünde boş aralık üzerinde sürüklemek bir taslak blok yapar ve sürüklenen
  aralıkla çağırır, basit bir tıklama bir saatlik aralıkla çağırır; ay görünümünde bir güne çift tıklamak tüm gün aralığıyla
  çağırır. Takvim etkinliği kendisi eklemez: `onCreate` içinde kendi listene ekle.
- **İçerik ve metinler.** `renderEvent(event, { view, time })` bir etkinliğin içeriğini değiştirir (varsayılan: başlık, saat
  ve yer). `labels` yerleşik her metni değiştirir (`allDay`, `more(n)`, `month`, `week`, `day`, `period`, `previous`,
  `today`, `next`, `view`, `help`, `moved(title, day, time)`). `locale` yalnızca tarihler için uygulama dilini geçersiz
  kılar. `help` takvimin altındaki ipucudur (`true`, `false` ya da kendi düğümün).
- **Hareket.** Dönem değişince ızgara gidiş yönünde kayar, bırakılan etkinlik yay gibi yerine oturur. `animate={false}`
  kapatır; azaltılmış hareket de anında geçer.

## Prop'lar

- `events` — etkinlik dizisi, sinyali ya da getter'ı. **Zorunlu.**
- `view`, `onView`, `date`, `onDate` — ne gösterildiği ve değişikliklerin nasıl bildirildiği.
- `onChange`, `onCreate`, `onSelect` — düzenlemeler, oluşturma ve etkinliğe tıklama / Enter.
- `step`, `hourHeight`, `startHour`, `weekends`, `height`, `nowLine` — zaman ızgarası.
- `editable`, `locale`, `toolbar`, `views`, `todayButton`, `help` — davranış ve çerçeve.
- `renderEvent`, `labels`, `animate`, `label` (erişilebilir ad, varsayılan "Calendar"), `class`.

## Örnek

```tsx
import { Scheduler, type SchedulerEvent } from "march/components/data/scheduler";

function Agenda(props: { initial: SchedulerEvent[]; save: (e: SchedulerEvent) => Promise<void> }) {
  let $events: SchedulerEvent[] = props.initial;
  let $view: "month" | "week" | "day" = "week";
  return <Scheduler events={$events} view={$view} onView={(v) => { $view = v; }} step={15}
    // the calendar already shows the moved event; save it and keep your list in sync
    onChange={(event, range) => {
      const next = { ...event, ...range };
      $events = $events.map((e) => (e.id === event.id ? next : e));
      void props.save(next);
    }}
    // creating is up to you: add an event for the range the user dragged
    onCreate={(range) => {
      $events = [...$events, { id: crypto.randomUUID(), title: "Yeni etkinlik", ...range }];
    }}
    renderEvent={(event, { time }) => <><b>{event.title}</b> <small>{time}</small></>} />;
}
```

## Erişilebilirlik ve klavye

Ay ve zaman ızgaraları sütun başlıklı `role="grid"`'dir. Ay görünümünde günler tek bir gezgin Tab durağıdır: ok tuşları
günler arasında gezer, Enter günü açar. Her etkinlik, adında başlığını, gününü, saatini ve yerini söyleyen bir düğmedir. Klavye
düzenlemeleri: Alt+oklar etkinliği taşır (zaman ızgarasında ↑ ↓ `step` kadar, ← → bir gün; sağdan sola dillerde ters),
Alt+Shift+↑ ↓ süresini değiştirir, PageUp ve PageDown dönemi değiştirir. Her değişiklik bir canlı bölgede duyurulur. Hareket,
hareket motoruna bağlıdır; azaltılmış hareket tercihi geçerlidir.

## Sık yapılan hatalar

- `onCreate`'in etkinliği eklemesini beklemek: yalnızca aralığı bildirir; kendi listene yeni bir etkinlik ekle.
- Yerel saat yerine saat dilimli metin vermek (`"2026-03-03T10:00:00Z"`): yerel `"YYYY-MM-DDTHH:mm"` metinleri kullan.
- Tüm gün etkinliğin bitişini dışlayıcı sanmak: son gündür, dahildir.
- Etkinlik dizisini değiştirmek (`$events.push(e)`): sinyal fark etsin diye diziyi yenisiyle değiştir
  (`$events = [...$events, e]`).
- Hafta görünümünde `height`'ı çok küçük bırakmak: zaman ızgarası `height` içinde kayar; ona yer ver (ya da gün görünümünü
  kullan).
