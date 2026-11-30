`DateRangePicker` bir dönem seçtirir: rapor filtrelerinde, analiz panolarında ve rezervasyon aramalarında kullanılan
bir başlangıç ve bitiş tarihi. Bir sıra hazır aralık gösterir ("Today", "Last 7 days", "Last 30 days", "Last 90 days",
"This month", "Custom"); bir hazır aralığa tek tıklama tüm aralığı ayarlar, "Custom" ise herhangi bir başlangıç ve bitiş
için iki DatePicker açar. Değer ISO tarih metinleriyle `{ from, to }`'dur; uçlardan biri `null` olabilir (açık aralık),
hiçbir şey seçilmemişse değer `null`'dır.

## Ne zaman kullanılır

- Veri için dönem filtresi (raporlar, grafikler, kayıtlar): hazır aralıklarıyla **DateRangePicker**.
- Hazır aralıksız bir başlangıç / bitiş çifti (seyahat, sözleşme): `presets={false}` ile DateRangePicker.
- Tek bir tarih: **DatePicker**. Kendi kurduğun bir aralığı gösteren ay ızgarası: `rangeFrom` / `rangeTo` ile
  **Calendar**.

## Nasıl çalışır

Bileşen bir kez çalışır ve iki canlı parçası olan bir `<div role="group">` döndürür:

- **Hazır aralık satırı.** Bir `Segmented` denetimi hazır aralıkları ve "Custom"u listeler. Hangi düğmenin seçili
  görüneceği değerden hesaplanır: `{ from, to }` bir hazır aralığınkine eşitse o, değilse "Custom". Bir hazır aralığa
  tıklamak aralığının bir kopyasını yazar; "Custom"a tıklamak yalnızca tarih çiftini açar, değeri değiştirmez.
- **Özel çift.** "Custom" etkinken ya da hazır aralık yokken gösterilen iki `DatePicker`. Her biri bir ucu düzenler ve
  diğerini korur. Birbirlerini sırada tutarlar: "From" seçicisi geçerli bitişin ötesine geçemez (`max` bitiş tarihidir),
  "To" seçicisi başlangıçtan önceye gidemez (`min` başlangıç tarihidir). Bileşenin `min` / `max`'ı dış sınırları
  belirler.
- `rangePresets(today)` hazır aralıkları kurar; `today` (varsayılan: gerçek bugün) referans günüdür ve canlıdır; bu,
  testleri ve ekran görüntülerini de sabit tutar.

## Prop'lar

- `value` / `bind:value` — `{ from: IsoDate | null, to: IsoDate | null }` ya da `null` (varsayılan).
- `presets` — kendi `RangePreset[]` listen (`{ id, label, range }`) ya da yalnızca tarih çifti için `false`.
  Varsayılan: hazır liste.
- `today` — hazır aralıkların referans günü. Varsayılan: bugün.
- `custom` — `false` "Custom" düğmesini kaldırır; yalnızca hazır aralıklar seçilebilir.
- `min`, `max` — çift için en erken / en geç tarih.
- `firstDay` — seçicilerin takviminde haftanın ilk günü.
- `labels` — `{ range, custom, from, to }`: hazır aralık satırının ("Date range"), özel düğmenin ("Custom") ve iki
  alanın ("From", "To") adları.
- `separator` — iki alan arasındaki işaret: `false` kaldırır; düğüm / metin / `() => node` "–" yerine geçer.
- `picker` — iki DatePicker'a da ek prop'lar (`icon`, `labels`, `calendar`, `locale`, `placeholder`).
- `id`, `disabled`, `readonly`, `labelledby`, `class` — `id` hazır aralık satırına gider; `disabled` iki satırı da
  devre dışı yapar; `readonly` yalnızca hazır aralık satırını (Sık yapılan hatalar'a bak).

## Olaylar

Bir hazır aralık tıklamasından ya da iki tarihten birinin değişiminden sonra tüm `{ from, to }` ile `onChange(range)`.

## Örnek

```tsx
import { DateRangePicker, rangePresets } from "march/ui";
import { Field, todayIso, addDays } from "march/forms";

function SalesFilter(props: { load: (from: string | null, to: string | null) => void }) {
  const today = todayIso();
  // the built-in presets plus "Yesterday", in the order we want
  const presets = [
    { id: "yesterday", label: "Yesterday", range: { from: addDays(today, -1), to: addDays(today, -1) } },
    ...rangePresets(today),
  ];
  let $range = presets[2]!.range; // "Last 7 days"
  return <Field label="Period" group>
    <DateRangePicker bind:value={$range} presets={presets} max={today}
      onChange={(r) => props.load(r?.from ?? null, r?.to ?? null)} />
  </Field>;
}
```

## Erişilebilirlik ve klavye

Sarmalayıcı, Field'ıyla adlandırılan bir `role="group"`'tur (`<Field group>` kullan). Hazır aralıklar "Date range"
adlı bir radiogroup'tur: Tab içine girer, ok tuşları gezinip seçer. Özel alanlar "From" ve "To" diye adlandırılır ve her
DatePicker gibi davranır (yazma, takvim için Alt+ArrowDown). Ayraç `aria-hidden`'dır.

## Sık yapılan hatalar

- "This month"un ayın son gününde bitmesini beklemek: ayın 1'inden bugüne kadardır.
- `value.from`'u denetlemeden okumak: bir şey seçilene kadar değer `null`'dır ve uçlardan biri `null` olabilir.
- `readonly`'nin tarihleri kilitlemesini beklemek: bu sürümde hazır aralık satırını devre dışı yapar ama özel
  DatePicker'ları yapmaz. Her şeyi kilitlemek için `disabled` kullan.
- Hazır aralıkları `Date` nesneleriyle kurmak: aralıklar ISO metinleridir (`march/forms`'taki `addDays`, `todayIso`
  yardımcı olur).
