`Calendar` bir ayı gün düğmelerinden oluşan bir ızgara olarak çizer; kullanıcı fareyle ya da klavyeyle bir gün seçer.
Her zaman görünürdür (açılır pencere ya da metin alanı yoktur): bir rezervasyon sayfasında, kenar çubuğundaki bir
filtrede ya da kendi panelinin içinde doğrudan kullanılır. Tarihler `Date` nesnesi olarak değil, düz ISO metinleri
(`"2026-03-14"`) olarak girer ve çıkar; gün hesapları UTC'de yapılır, bu yüzden yaz saati geçişi hiçbir zaman bir günü
kaydırmaz. DatePicker ve DateRangePicker açılır pencerelerinde aynı Calendar'ı kullanır.

## Ne zaman kullanılır

- Ekranda duran bir aydan gün seçmek (teslimat günü, listeyi güne göre süzmek): **Calendar**.
- Form alanına yazılan, istenince takvimi açılan bir tarih: **DatePicker** (Calendar'ı bir Popover içine koyar).
- Başlangıç ve bitiş tarihi ya da "Son 7 gün" gibi hazır aralıklar: **DateRangePicker**.
- Tarih ile birlikte günün saati: **DateTimeInput**.
- Günlere ve saatlere yerleşen etkinlikler: Calendar değil **Scheduler**.

## Nasıl çalışır

Bileşen bir kez çalışır. İçinde tek bir sinyal tutar: *odaktaki gün* (klavye imlecinin durduğu gün); bu günün ayını
çizer. Başlangıçta odaktaki gün geçerli değerdir; değer yoksa `initial`, o da yoksa bugündür ve `clampIso` ile
`min` / `max` içine çekilir.

- Altı haftalık ızgara (her zaman 42 gün, böylece yükseklik zıplamaz) yalnızca gösterilen ay, dil ya da haftanın ilk
  günü değişince yeniden kurulur. Aynı ay içinde imleci taşımak ya da değeri değiştirmek yalnızca öznitelikleri günceller:
  `tabindex`, `aria-selected`, `aria-disabled`, `aria-current` ve odak / aralık sınıfları.
- Bir gün seçmek (tıklama, Enter ya da Boşluk) değeri `bind:value` / `setValue` / `onChange` üzerinden yazar, sonra
  `onPick(iso)` çağrılır. Devre dışı bir gün asla seçilmez.
- Değer dışarıdan başka bir aydaki bir güne değiştirilirse takvim kendiliğinden o aya geçer.
- Izgaranın üstündeki ay satırı bir **PeriodNav**'dır: ortada ay adı (kibar bir canlı bölge; ay değişince ekran
  okuyucu "Nisan 2026" der) ve önceki / sonraki IconButton'ları. Odaktaki gün `min` / `max` içine sıkıştırıldığı için
  düğmeler izin verilen ayların dışına çıkamaz.
- Önceki ve sonraki aya ait hücreler soluk gösterilir (`m-cal-out`) ama yine seçilebilir.
- `m:color="brand-orange"` (ya da herhangi bir renk belirteci) seçimi, bugün halkasını ve aralığı renklendirir.

## Prop'lar

- `value` / `bind:value` — seçilen gün; `IsoDate` ya da `null` (varsayılan). Sinyal, erişimci ya da düz başlangıç değeri.
- `onChange(iso)` — her seçimde çağrılır, March'taki her denetimde olduğu gibi.
- `onPick(iso)` — seçimden sonra çağrılır; DatePicker açılır penceresini bununla kapatır.
- `min`, `max` — ISO tarihler; öncesi / sonrası `aria-disabled` olur ve seçilemez. Canlıdır.
- `isDisabled(iso)` — seçilemeyecek başka günler için `true` döndür (tatiller, dolu günler). İçinde okunan bir sinyal
  günleri günceller.
- `disabled`, `readonly` — hiçbir gün seçilemez; aylar yine gezilebilir.
- `firstDay` — ilk sütun: `0` Pazar … `6` Cumartesi. Varsayılan: dile göre (tarayıcıda hafta bilgisi yoksa Pazartesi).
- `locale` — ay ve gün adlarının dili. Varsayılan: uygulamanın dili (`march/i18n`).
- `initial` — değer yokken gösterilen ay. Varsayılan: bugün.
- `rangeFrom`, `rangeTo` — bir aralığı vurgular: iki uç `aria-selected` alır, aradaki günler `m-cal-range` sınıfını.
- `autoFocus` — bağlandıktan hemen sonra geçerli güne odaklanır (DatePicker'ın açılır penceresi kullanır).
- `onEscape()` — ızgarada Escape'e basılınca çağrılır (Escape yalnızca bu verilmişse işlenir).
- `labels` — `{ prevMonth, nextMonth }`: ay düğmelerinin adları (varsayılan "Previous month" / "Next month").
- `nav` — `false` iki ay düğmesini kaldırır; PageUp / PageDown ayı yine değiştirir.
- `prevIcon`, `nextIcon` — ay düğmelerinde ok yerine gösterilen içerik (düğüm, metin ya da `() => node`).
- `weekdays` — `false` gün adları satırını kaldırır.
- `renderDay(iso, day)` — gün numarası yerine hücre içeriği (dolu günlerin altında nokta, bir fiyat).
- `class` — kök `.m-cal` elementine eklenen sınıflar.

## Olaylar

Yukarıdaki `onPick`, `onChange` ve `onEscape`. Izgaranın bunların dışında kendi olayı yoktur.

## Örnek

```tsx
import { Calendar } from "march/ui";
import { todayIso } from "march/forms";

function DeliveryDay(props: { full: Set<string> }) {
  let $day: string | null = null;
  return <section>
    <Calendar
      bind:value={$day}
      min={todayIso()}
      // full days and Sundays cannot be picked
      isDisabled={(iso) => props.full.has(iso) || new Date(iso).getUTCDay() === 0}
      // a dot under days that are almost full
      renderDay={(iso, d) => props.full.has(iso) ? <span class="busy">{d}</span> : String(d)}
      m:color="brand-green"
    />
    <p>{$day ? `Delivery on ${$day}` : "Pick a day"}</p>
  </section>;
}
```

## Erişilebilirlik ve klavye

Izgara `role="grid"`'dir ve ay başlığıyla adlandırılır. Tab sırasında yalnızca bir gün bulunur (gezici `tabindex`); Tab
ızgaraya tek adımda girer ve çıkar. Tuşlar: ← → bir gün (sağdan sola sayfalarda yön ters çevrilir), ↑ ↓ bir hafta,
Home / End haftanın başı / sonu, PageUp / PageDown bir ay, Shift+PageUp / PageDown bir yıl, Enter ya da Boşluk seçer,
Escape `onEscape`'i çağırır. Her gün düğmesinin tam okunan bir adı vardır ("Cumartesi 14 Mart 2026"); bugün
`aria-current="date"`, seçilen günler `aria-selected`, seçilemeyenler `aria-disabled` taşır.

## Sık yapılan hatalar

- `Date` nesnesi vermek: değer bir ISO metni olmalıdır. `date.toISOString().slice(0, 10)` ile çevir (dikkat: bu UTC
  günüdür) ya da `"YYYY-MM-DD"` metnini kendin kur.
- `renderDay`'in gösterdiği veri değişince yeniden çizilmesini beklemek: gün hücreleri ay değişince ya da farklı bir
  `renderDay` fonksiyonu verince yeniden çizilir; içinde okunan bir sinyal değişince çizilmez. Veri değişince yeni bir
  fonksiyon ver (ya da Calendar'ı yeniden çiz).
- `disabled` / `readonly`'nin ayı dondurmasını beklemek: yalnızca seçmeyi engellerler (ızgarada `aria-disabled` /
  `aria-readonly`); aylar yine gezilebilir.
- `rangeFrom` / `rangeTo`'nun tıklamayla aralık kuracağını sanmak: yalnızca vurgularlar. Aralığı DateRangePicker kurar.
