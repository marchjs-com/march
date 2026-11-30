`CheckboxGroup` bir seçenek listesini onay kutuları olarak gösterir ve kullanıcının istediği kadarını işaretlemesine
izin verir: bir kursun yapıldığı günler, takip edilecek konular, bir planın ek hizmetleri. Değeri, işaretlenen
seçeneklerin değerlerinden oluşan bir **dizidir** (`["mon", "wed"]`). Her seçeneği `Checkbox` ile aynı görünümle çizer
(`classic`, `soft`, `chip`, `card`, `toggle`); böylece chip'lerden ya da plan kartlarından oluşan bir grup tek satır
kodla kurulur.

## Ne zaman kullanılır

- Birden çok seçenek, istenen sayıda seçilebilir: **CheckboxGroup**.
- Tek bir evet / hayır: **Checkbox**.
- Birkaç seçenekten tam olarak biri: **RadioGroup**, **Segmented** ya da **ChoicePicker**.
- Çok sayıda seçenek (yaklaşık ondan fazla) ya da sunucudan gelen seçenekler: yazdıkça süzen ve seçilenleri chip
  olarak gösteren `multiple` ile **Combobox** (ya da MultiSelect).

## Nasıl çalışır

Bileşen bir kez çalışır ve bir `<div role="group">` döndürür. İçindeki seçenek listesi `props.options`'ı okuyan bir
işlev alt öğesiyle çizilir; seçenekler değişince (sinyal ya da erişimci) satırlar yeniden çizilir, yalnızca değer
değişince her girdinin `checked` durumu güncellenir.

- `options` normalleştirilir: nesne dizisi `value`, `label`, `hint`, `icon`, `meta`, `disabled` alanlarını korur; düz
  bir dizide (`["a", "b"]`) her öğe hem değer hem etikettir; `"Pzt, Sal, Çar"` gibi bir metin virgüllerden bölünür.
- Bir seçeneği işaretlemek değerini dizinin sonuna ekler, işareti kaldırmak çıkarır. Dizi seçenek sırasında değil,
  **tıklama sırasındadır**. Değerler kimlikle, nesnelerde JSON halleriyle karşılaştırılır; nesne değerler de çalışır.
- `disabled` ya da `readonly` tüm girdileri devre dışı yapar; bir seçenekteki `disabled: true` yalnızca onu kapatır.
- Her girdi kendi id'sini alır: ilki grubun (ya da Field'ın) id'si, diğerleri `<id>-1`, `<id>-2` …; hepsi aynı `name`'i
  paylaşır.
- `colors="brand"` *i*. seçeneğe sıradaki HADİ rengini verir (turuncu, mavi, yeşil, mor, yeniden); renk belirteçleri
  listesi de aynı biçimde kullanılır. Verilmezse tüm seçenekler geçerli renk belirtecini (`m:color`) kullanır.

## Prop'lar

- `value` / `bind:value` — işaretlenen değerlerin dizisi. Varsayılan `[]`.
- `options` — `[{ value, label, hint?, icon?, meta?, disabled? }]`, `[value]` ya da virgülle ayrılmış metin. `hint`,
  `icon` ve `meta` (fiyat, rozet) `card` görünümünde gösterilir; `hint` diğer görünümlerde küçük metin olarak da çıkar.
- `inline` — seçenekleri sütun yerine yan yana dizer.
- `variant`, `size`, `shape`, `icon`, `animate` — her seçeneğin görünümü, `Checkbox`'takiyle aynı.
- `colors` — `"brand"` ya da seçeneklere sırayla verilen renk belirteçleri dizisi.
- `id`, `name`, `disabled`, `readonly`, `invalid`, `aria-label`, `describedby`, `labelledby`, `onBlur`, `class` — her
  denetimin aldığı prop'lar. `invalid`, `aria-label` ve `describedby` grup elementine yazılır.

## Olaylar

Her işaretlemeden sonra yeni dizinin tamamıyla `onChange(values)`; her girdide `onBlur`.

## Örnek

```tsx
import { CheckboxGroup } from "march/ui";
import { Field } from "march/forms";
import { users, cloud } from "march/icons";

function CourseForm() {
  let $days: string[] = ["mon"];
  let $addons: string[] = [];
  return <>
    {/* a row of chips; each day takes the next brand colour */}
    <Field label="Days" group>
      <CheckboxGroup bind:value={$days} inline variant="chip" colors="brand" options="Mon, Tue, Wed, Thu, Fri" />
    </Field>
    {/* plan add-ons as cards with a description and a price */}
    <Field label="Add-ons" group>
      <CheckboxGroup bind:value={$addons} variant="card" options={[
        { value: "seats", label: "Extra seats", hint: "Up to 10 people", icon: users, meta: "$49" },
        { value: "backup", label: "Daily backup", hint: "Kept for 30 days", icon: cloud, meta: "$9" },
      ]} />
    </Field>
    <p>{$days.length} days, {$addons.length} add-ons</p>
  </>;
}
```

## Erişilebilirlik ve klavye

Sarmalayıcı `role="group"`'tur; çevreleyen `Field` (tek bir girdiyi değil grubu adlandıran `<Field group>` kullan) ya
da `labelledby` / `aria-label` ile adlandırılır. Her seçenek kendi `<label>`'ı içinde gerçek bir onay kutusudur: Tab
seçenekten seçeneğe geçer, Boşluk işaretler. `invalid` grupta `aria-invalid` yazar; Field'ın ipucu ve hatası
`aria-describedby` ile bağlanır.

## Sık yapılan hatalar

- Diziyi yerinde değiştirmek (`$days.push("fri")`): sinyal bunu görmez. Yeni bir dizi ata: `$days = [...$days, "fri"]`.
- Dizinin sırasına güvenmek: tıklamaları izler. Sıra önemliyse kendin sırala (`order.filter((d) => $days.includes(d))`).
- `group` olmadan düz `<Field>` kullanmak: etiket o zaman bütün grubu adlandırmak yerine tek bir girdiyi gösterir.
- Etiketlerin değerlerden farklı olması gerekirken virgüllü metin vermek: `"Pzt, Sal"`'da her parça hem değer hem
  etikettir. Nesne kullan.
