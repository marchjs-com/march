`DatePicker` tek bir tarih için bir form alanıdır. Kullanıcı tarihi kendi ülkesinin sırasıyla yazabilir (Almancada
`14.03.2026`, Amerikan İngilizcesinde `3/14/2026`) ya da takvim düğmesine tıklayıp bir ay ızgarasından gün seçebilir.
Değer bir ISO tarih metni (`"2026-03-14"`) ya da `null`'dır; böylece doğrudan JSON'a gider ve metin olarak doğru sıralanır.
Olmayan tarihler (31 Şubat) yazılamaz; `min` / `max` dışındaki tarihler saklanmak yerine işaretlenir.

## Ne zaman kullanılır

- Formda bir tarih (doğum günü, son tarih, teslimat günü): **DatePicker**.
- Her zaman ay ızgarası olarak görünmesi gereken bir tarih: **Calendar**.
- Başlangıç ve bitiş tarihi ya da "Son 30 gün" gibi hazır aralıklar: **DateRangePicker**.
- Tek zaman damgası olarak saklanan tarih ve saat: **DateTimeInput**. Yalnızca saat: **TimeInput**.

## Nasıl çalışır

Bileşen bir kez çalışır ve metin girdisini, takvim IconButton'ını ve bir `Calendar` taşıyan Popover'ı içeren bir
`<span class="m-affix m-date">` döndürür.

- **Yazma.** Girdi, March'ın tarih maskesini (`march/mask`, date türü) dilin sırasıyla çalıştırır. Ayraçlar
  kendiliğinden gelir, günde tek bir `4` `04` olur; 13. ay ya da ayda olmayan bir gün (`31.02`, `29.02.2023`) kısa bir
  sallanmayla reddedilir; tam bir ISO metni (`2026-03-14`) de okunur. Değer yalnızca tarih tamamlanıp geçerli olunca
  yazılır; yarım yazılmışken değer değişmez.
- **Aralık dışı.** `min` / `max` dışındaki tam bir tarih `aria-invalid` yazar ve saklanmaz.
- **Alandan çıkış.** Yarım ya da aralık dışı bir tarih geçerli değere geri döndürülür. Boşaltılan alan `null` yazar.
- **Takvim.** Düğme (ya da Alt+ArrowDown, ya da boş alanda ArrowDown) bütün denetime bağlı bir Popover açar; içindeki
  Calendar geçerli güne odaklanır. Bir seçim değeri yazar, açılır pencereyi kapatır ve odağı girdiye geri verir;
  Escape de aynı biçimde kapatır. `min`, `max`, `firstDay` ve `locale` aktarılır; `calendar` başka Calendar prop'ları
  ekler.
- Yer tutucu dilden kurulur (`DD.MM.YYYY`, `MM/DD/YYYY`) ve dille birlikte değişir.

## Prop'lar

- `value` / `bind:value` — `IsoDate` (`"YYYY-MM-DD"`) ya da `null`. Varsayılan `null`.
- `min`, `max` — izin verilen en erken / en geç ISO tarihler; yazma ve takvim için.
- `firstDay` — takvim haftasının ilk günü, `0` Pazar … `6` Cumartesi. Varsayılan: dile göre.
- `locale` — gün, ay ve yıl sırası, yer tutucu ve takvimdeki adlar. Varsayılan: uygulamanın dili.
- `placeholder` — kendi yer tutucu metnin.
- `maskPlaceholder` — `"lazy"` (varsayılan: ayraçlar yazdıkça çıkar) ya da `"eager"` (tüm şablon `__.__.____`).
- `motion` — ret sallanması: `false` kapatır, `(el) => …` kendi hareketini oynatır.
- `icon` — takvim düğmesi: `false` kaldırır (klavye takvimi yine açar); düğüm, metin ya da `() => node` ikonun yerine
  geçer.
- `labels` — `{ choose, prevMonth, nextMonth }`: düğmenin ve açılır pencerenin adı (varsayılan "Choose date") ve
  takvimin ay düğmelerinin adları.
- `calendar` — açılır penceredeki Calendar'a ek prop'lar: `isDisabled`, `renderDay`, `weekdays`, `prevIcon`, …
- `id`, `name`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `describedby`, `onFocus`, `onBlur`,
  `class` — ortak denetim prop'ları, girdide (`class` sarmalayıcıda).

## Olaylar

Tam ve geçerli bir tarih yazılınca ya da seçilince, ya da alan boşaltılınca `onChange(iso | null)`; girdiden `onBlur` /
`onFocus`.

## Örnek

```tsx
import { DatePicker } from "march/ui";
import { Field, todayIso, addDays } from "march/forms";

function ReturnForm(props: { holidays: Set<string> }) {
  let $pickup: string | null = null;
  const today = todayIso();
  return <Field label="Pick-up date" help="Within the next 30 days">
    <DatePicker
      bind:value={$pickup}
      min={today}
      max={addDays(today, 30)}
      // the calendar greys out holidays (typing still accepts them, see below)
      calendar={{ isDisabled: (iso) => props.holidays.has(iso) }}
    />
  </Field>;
}
```

## Erişilebilirlik ve klavye

Girdi, Field'ıyla adlandırılan sıradan bir metin alanıdır (rakam tuş takımı için `inputmode="numeric"`); yazılan tarih
olanaksız ya da aralık dışıyken `aria-invalid` yazılır. Takvim düğmesi "Choose date" der, `aria-haspopup="dialog"` ve
`aria-expanded` taşır. Alt+ArrowDown (ya da boş alanda ArrowDown) takvimi açar; içeride Calendar tuşları geçerlidir
(oklar, PageUp / PageDown, Home / End, seçmek için Enter); Escape ya da bir seçim odağı girdiye döndürür.

## Sık yapılan hatalar

- `calendar.isDisabled`'ın yazılan tarihleri engellemesini beklemek: yalnızca takvimdeki günleri soldurur. Değeri ayrıca
  doğrula (ör. formun şemasında).
- `Date` nesneleriyle karşılaştırmak: değer bir metindir; ISO metinlerini doğrudan karşılaştır (`$a < $b`) ya da saat
  dilimine dikkat ederek çevir.
- `readonly`'nin takvimi kullanılabilir bırakmasını beklemek: `readonly` yazmayı da takvim düğmesini de engeller.
- Her tuş vuruşunda kaydedip yarım tarihin neden olmadığını merak etmek: `onChange` yalnızca tam ve geçerli tarihlerde
  çalışır; o zamana kadar eski değer kalır.
