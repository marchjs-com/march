`RadioGroup`, içlerinden tam olarak birinin seçilebildiği bir seçenekler kümesi gösterir: kargo yöntemi, plan, tişört
bedeni, bildirim sıklığı. Her seçenek görünür kalır; kişi seçmeden önce karşılaştırabilir, sana gelen değer de seçilen
seçeneğin kendi değeridir (metin, sayı, nesne). Klavye ve ekran okuyucu davranışı için gerçek `<input type="radio">`
öğeleri kullanır ve her birinin yanına kendi kutusunu çizer; beş görünümü vardır: klasik radyo noktaları, yumuşak renkli
kutular, chip'ler, başlık-açıklama-fiyat taşıyan büyük kartlar ya da birleşik parçalar.

## Ne zaman kullanılır

- Hepsinin görülmesi gereken 2–7 seçenekten biri: **RadioGroup**.
- Bir araç çubuğunda ya da başlıkta 2–5 kısa seçenek arasında kompakt geçiş (Liste / Izgara): **Segmented**.
- Çok seçenek ya da dar alan: **Select** (yerel seçici) ya da **Combobox** (aranabilir).
- Birden çok seçim: **CheckboxGroup**.
- Tek bir aç / kapa: **Toggle** ya da **Checkbox**.
- Form dışında, açılır pencere içinde ikonlu ve ipuçlu seçenekler: **OptionList**.

## Nasıl çalışır

Bileşen bir kez çalışır ve `role="radiogroup"` olan bir `div` döndürür. Seçenekler `options`'tan çizilir ve o
değişince (erişimci olabilir) yeniden çizilir. Her seçenek, görsel olarak gizli bir yerel radyo, çizilen kutu ve metni
tutan bir `label.m-check`'tir; seçeneğin herhangi bir yerine tıklamak onu seçer.

- **Değer.** `bind:value`, bir sinyal, `value` + `onChange` ya da denetimsiz başlangıç; varsayılan `null` (seçim yok).
  Bir seçeneği seçmek `option.value`'yu türünü koruyarak yazar. Değere `===` olan seçenek, nesnelerde ise ikisi aynı
  JSON'a dönüşen seçenek seçili sayılır.
- **Seçenekler.** `["S", "M", "L"]` (her değer kendi etiketidir), `[{ value, label, hint?, icon?, meta?, disabled? }]`
  ya da virgülle ayrılmış `"S, M, L"` metni. `hint` ikinci satırdır; `icon` ve `meta` (fiyat, rozet) yalnız `card`
  görünümünde çizilir.
- **Ad ve id'ler.** Tüm radyolar tek bir `name` paylaşır (seninki, yoksa grubun id'si); tarayıcı onları tek grup sayar.
  İlk radyo Field'ın id'sini alır; `<label for>` ona ulaşır.
- **Görünüm.** `variant`, `size`, `colors` ve `animate` ortak seçim stillerinden gelir. Nokta yaylanarak belirir,
  kartın tik rozeti çizilerek gelir; `prefers-reduced-motion` ya da `animate={false}` bunu anlık yapar.

## Prop'lar

- `value` / `bind:value` — seçilen seçeneğin değeri, varsayılan `null`; her seçimde `onChange(value)`.
- `options` — yukarıya bak; pratikte zorunludur.
- `inline` — seçenekleri sütun yerine yan yana dizer.
- `variant` — `"classic"` (varsayılan), `"soft"`, `"chip"`, `"card"`, `"segmented"` (birleşik düğmeler, seçili olan
  dolu) ya da `"toggle"`.
- `size` — `"sm"`, `"md"` (varsayılan), `"lg"`: kutu, iç boşluk ve yazı boyutu.
- `shape` — `chip`, `toggle`, `segmented` ve `card` için köşe biçimi (`"square"`, `"rounded"`, `"circle"`); radyo
  noktaları hep yuvarlaktır.
- `colors` — `"brand"` (her seçenek sıradaki marka rengini alır) ya da seçeneklere sırayla verilen renk token'ları.
- `animate` — hareket olmaması için `false`.
- Ortak denetim prop'ları: `id`, `name`, `disabled` (tüm seçenekler), `readonly` (görünür, değiştirilemez), `invalid`,
  `describedby`, `labelledby`, `aria-label`, `onBlur`, `class`.

## Olaylar

Kişi bir seçenek seçince (tıklama, Boşluk ya da hem taşıyıp hem seçen bir ok tuşu) `onChange(value)`.

## Örnek

```tsx
import { RadioGroup, Field } from "march/ui";

const plans = [
  { value: "free", label: "Free", hint: "1 project, community support", meta: "€0" },
  { value: "pro", label: "Pro", hint: "Unlimited projects, e-mail support", meta: "€12 / month" },
  { value: "team", label: "Team", hint: "Shared workspaces and roles", meta: "€30 / month", disabled: true },
];

function Checkout() {
  let $plan = "pro";
  let $size: string | null = null;
  return <div>
    {/* group: the Field label names the whole group */}
    <Field label="Plan" group><RadioGroup bind:value={$plan} variant="card" options={plans} /></Field>
    <Field label="T-shirt size" group><RadioGroup bind:value={$size} inline options="S, M, L, XL" /></Field>
    <p>{$size ? `Size ${$size} on the ${$plan} plan` : "Choose a size"}</p>
  </div>;
}
```

## Erişilebilirlik ve klavye

Tek bir `name` paylaşan yerel radyolardan oluşan, Field'ı (Field'da `group` ile `aria-labelledby`) ya da `aria-label`
ile adlandırılan bir `role="radiogroup"`; `aria-invalid` ve `aria-describedby` Field'dan gelir. Tab gruba seçili
seçenekten (ya da ilkinden) girer, bir sonraki Tab ile çıkar; içeride ok tuşları hem taşır hem seçer. Devre dışı
seçenekler atlanır. Çizilen kutular süstür (`aria-hidden`).

## Sık yapılan hatalar

- Grubu `group` olmadan bir Field'a sarmak: etiket bu durumda yalnız ilk radyoyu gösterir; `group` ekle.
- `FormData`'nın yazılı değerini vermesini beklemek: yerel form seçeneğin değerini metin olarak gönderir (sayı `"25"`,
  nesne JSON'u olarak); geri çevir ya da bağlı değeri oku (ya da March'ın Form'unu kullan).
- Seçeneğin nesnesinden biraz farklı yeni bir nesneyi `value` olarak vermek: JSON ile eşleşir, anahtar sırası ve fazla
  alanlar önemlidir; değer olarak id kullanmayı tercih et.
- Hemen uygulanan evet / hayır ayarı için RadioGroup kullanmak: bunu Toggle daha iyi anlatır.
