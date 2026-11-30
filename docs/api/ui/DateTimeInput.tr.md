`DateTimeInput`, bir toplantının başladığı ya da bir gönderinin yayına girdiği an gibi bir zaman noktasını yan yana iki
alanla düzenletir: gün için bir DatePicker, saat ve dakika için bir TimeInput. Kullanıcı **yerel** saati görür ve yazar;
kodunun aldığı değer ise **UTC**'de tek bir ISO zaman damgasıdır, tıpkı `new Date().toISOString()` gibi
(`"2026-03-14T08:30:00.000Z"`); sunucuya göndermeye ya da veritabanında saklamaya hazırdır.

## Ne zaman kullanılır

- Sunucunun zaman damgası olarak sakladığı tek bir an (etkinlik başlangıcı, zamanlanmış yayın, hatırlatıcı):
  **DateTimeInput**.
- Saatsiz bir takvim tarihi (doğum günü, son tarih): **DatePicker**. Yalnız tarih olan bir değeri zaman damgası olarak
  saklamak onu saat dilimleri arasında kaydırır.
- Tarihsiz bir günün saati (açılış saatleri): **TimeInput**.
- Başlangıç ve bitiş: iki DateTimeInput ya da tam günler yetiyorsa **DateRangePicker**.

## Nasıl çalışır

Bileşen bir kez çalışır ve iki iç sinyal tutar: yerel tarih (`"YYYY-MM-DD"`) ve yerel saat (`"HH:MM"`):

- **Gelen değer.** Bağlı değer her değiştiğinde March'ın `toDate`'i ile okunur (ISO metni, `Date`, saniye ya da
  milisaniye cinsinden sayı ya da Firestore benzeri `{ seconds }` nesnesi) ve yerel tarih ve saate bölünür. Boş değer
  iki alanı da temizler.
- **Giden değer.** Alanlardan biri değişince ikisi **yerel** saat diliminde birleştirilir
  (`new Date(y, m - 1, d, hh, mm)`) ve `toISOString()` olarak yazılır. Tarih yoksa `null` yazılır. Tarih var ama saat
  alanı boşsa `defaultTime` kullanılır (varsayılan `"00:00"`).
- Saniye ve milisaniye düzenlenmez: saniyeli verilen bir değer saat ve dakikayı gösterir, bir sonraki düzenleme `:00`
  saniye yazar.
- `disabled` ve `readonly` iki alanda da canlıdır; `min`, `max`, `firstDay` ve `picker` bileşen oluşturulurken
  DatePicker'a aktarılır.

## Prop'lar

- `value` / `bind:value` — ISO zaman damgası (UTC) ya da `null`. Varsayılan `null`. Girişte `Date` ya da sayı da kabul
  eder; çıkışta her zaman ISO metni yazar.
- `defaultTime` — yalnız tarih girildiğinde kullanılan saat, `"HH:MM"`. Varsayılan `"00:00"`.
- `min`, `max` — tarih kısmı için en erken / en geç **tarih** (ISO gün). Saat sınırı yoktur.
- `firstDay` — takvimde haftanın ilk günü.
- `timeLabel` — saat alanının erişilebilir adı. Varsayılan "Time".
- `picker` — DatePicker'a ek prop'lar (`icon`, `labels`, `calendar`, `locale`, `placeholder`).
- `id` — tarih alanının id'si (varsayılan: Field'ın id'si); böylece Field etiketi tarihi gösterir.
- `aria-label` — Field dışındayken tarih alanının adı (varsayılan "Date").
- `disabled`, `readonly`, `onBlur` (tarih alanı), `class` — ortak denetim prop'ları.

## Olaylar

Tarih ya da saat tam bir değere değişince `onChange(iso | null)`.

## Örnek

```tsx
import { DateTimeInput } from "march/ui";
import { Field, todayIso } from "march/forms";

function SchedulePost(props: { publish: (at: string) => void }) {
  let $at: string | null = null;
  return <form on:submit|prevent={() => $at && props.publish($at)}>
    <Field label="Publish at" help="Your local time">
      {/* a date alone means 09:00; no dates in the past */}
      <DateTimeInput bind:value={$at} defaultTime="09:00" min={todayIso()} timeLabel="Publish time" />
    </Field>
    {/* the stored value is UTC: show it back in local time */}
    <p>{$at ? new Date($at).toLocaleString() : "Not scheduled"}</p>
  </form>;
}
```

## Erişilebilirlik ve klavye

Tab sırasında iki sıradan girdi. Field içinde tarih kısmı Field'ın etiketini alır; Field dışında `aria-label` ya da
"Date" ile adlandırılır. Saat kısmı `timeLabel` ("Time") ile adlandırılır. Her parçanın kendi klavyesi vardır: DatePicker
takvimini Alt+ArrowDown ile açar, TimeInput yazılan rakamları alır.

## Sık yapılan hatalar

- Değeri yerel saat sanmak: değer UTC'dir (`…Z`). Göstermek için `new Date(value)` ile çevir, metni asla kesme.
- Değeri yalnız tarih olan bir metinle karşılaştırmak (`$at > "2026-03-14"`): `Date` nesnelerini ya da tam zaman
  damgalarını karşılaştır.
- `min` / `max`'ın günün saatini sınırlamasını beklemek: yalnızca tarihi sınırlarlar.
- Yalnız tarih olan bir alan için kullanmak: yerel gece yarısında saklanan bir doğum günü başka bir saat diliminde bir
  önceki gün okunabilir. DatePicker kullan.
