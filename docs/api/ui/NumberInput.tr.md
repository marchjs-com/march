`NumberInput`, her ülkedeki insanların sayı yazdığı gibi davranan bir sayı metin alanıdır: Alman bir kullanıcı `12,5`,
Amerikalı biri `12.5` yazabilir; ikisi de `12.5` sayısını saklar. Sayı oluşturamayacak karakterler yazılırken reddedilir;
böylece değer her zaman gerçek bir `number` ya da `null`'dır, asla `NaN` ya da metin değildir. Sayısal bir alanın
gerisini de bilir: `min` / `max`, belirli sayıda ondalığa yuvarlama, binlik ayırıcılar, ArrowUp / ArrowDown adımları ve
"kg" gibi bir önek ya da sonek. Ailesi yaygın durumlar için hazır ayarlar sunar: **IntInput**, **MoneyInput** ve
**PercentInput**.

## Ne zaman kullanılır

- Bir sayı saklayan her alan (adet, ağırlık, fiyat, oran): **NumberInput** ya da hazır ayarlarından biri.
- Yalnız tam sayılar: **IntInput**. Para birimi simgeli tutar: **MoneyInput**. Yüzdeler: **PercentInput**.
- Bir aralıkta sürüklenerek seçilen değer (ses, saydamlık): **Slider**.
- Aslında kod olan "sayılar" (posta kodu, kart numarası, telefon, PIN): maskeli **TextInput**, **PhoneInput** ya da
  **CodeInput**; baştaki sıfırları korurlar ve hiç toplanmazlar.
- Neden `<input type="number">` değil: tarayıcılar ondalık virgülde anlaşamaz, `e`'yi kabul eder ve değeri metindir.

## Nasıl çalışır

Bileşen bir kez çalışır ve tek bir `<input type="text">` döndürür (önek / sonek verildiyse sarılmış olarak). Yazma,
March'ın sayı maskesiyle (`march/mask`) `mask` davranışı tarafından yönetilir; maske dilden ve prop'larından kurulur ve
onlar değişince yeniden kurulur:

- **Yazarken.** Dilin ayırıcıları kullanılır (`grouping` ile binlik ayırıcılar yazarken eklenir); tek ondalık ayırıcı
  olarak `,` da `.` da kabul edilir; `min` negatife izin veriyorsa `-` işareti değiştirir; sayı oluşturmayacak bir
  karakter, `max`'ı aşacak ya da `decimals`'ı geçecek bir rakam alanın kısa bir sallanmasıyla (`motion`) reddedilir.
  Her kabul edilen değişiklikte değer yazılır. Geri al / yinele (Ctrl+Z / Ctrl+Y) çalışır.
- **Alandan çıkınca.** Değer `min` / `max` içine sıkıştırılır, `decimals`'a yuvarlanır ve `minDecimals`'a kadar
  sıfırla doldurulur (`3` → `3.00`).
- **Ok tuşları.** ArrowUp / ArrowDown `step` kadar ekler ya da çıkarır (alan boşsa `0`'dan), sıkıştırır ve yuvarlar.
- **Ölçek.** `scale`, alanın sakladığından farklı bir birim göstermesini sağlar: gösterilen = değer × scale.
  PercentInput `scale={100}` kullanır.
- **Dışarıdan.** Koddan verilen bağlı bir değer biçimlenmiş gösterilir; `min` / `max` dışındaki bir değer olduğu gibi
  gösterilir, geçersiz işaretlenir ve alan odağı kaybedince sıkıştırılır.
- Sonuçlar 15 anlamlı basamağa yuvarlanır; `0.1 + 0.2` adımları `0.30000000000000004` değil `0.3` gösterir.

## Prop'lar

- `value` / `bind:value` — `number | null`. Varsayılan `null` (boş alan).
- `min`, `max` — saklanan birimde sınırlar. `max` yazarken rakamları reddeder; ikisi de çıkışta ve ok adımlarında
  sıkıştırır. `min >= 0` ise eksi işareti yazılamaz.
- `step` — ArrowUp / ArrowDown miktarı, **gösterilen** birimde. Varsayılan `1`.
- `decimals` — en fazla ondalık basamak (yazım orada durur; değer yuvarlanır). Varsayılan: 10'a kadar.
- `minDecimals` — her zaman gösterilen ondalık basamak, sıfırla doldurulur (`2` ile `3` → `3.00`).
- `grouping` — binlik ayırıcıları gösterir. Varsayılan `false`.
- `scale` — gösterilen = değer × scale. Varsayılan `1`.
- `locale` — sayı biçiminin dili. Varsayılan: uygulamanın dili.
- `prefix`, `suffix` — alanın çerçevesi içinde önde / arkada metin ya da düğüm (`"₺"`, `"kg"`).
- `motion` — ret sallanması: `false` kapatır, `(el) => …` işlevi kendi hareketini oynatır.
- `ref(el)` — `<input>` elementini alır.
- `placeholder`, `inputmode`, `autocomplete` — girdiye geçer. `inputmode` negatif olmayan tam sayılarda `numeric`,
  diğerlerinde `decimal` varsayılır.
- `id`, `name`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `describedby`, `onFocus`, `onBlur`,
  `class` — ortak denetim prop'ları (önek ya da sonek varken `class` sarmalayıcıya gider).

## Olaylar

Kabul edilen her değişiklikten, ok adımından ve çıkıştaki sıkıştırmadan sonra yeni `number | null` ile
`onChange(value)`.

## Örnek

```tsx
import { NumberInput } from "march/ui";
import { Field } from "march/forms";

function Shipment() {
  let $weight: number | null = null;
  let $boxes: number | null = 1;
  return <>
    <Field label="Weight" help="Up to 30 kg per parcel">
      {/* 1 decimal, never negative, "kg" inside the frame */}
      <NumberInput bind:value={$weight} min={0} max={30} decimals={1} step={0.5} suffix="kg" />
    </Field>
    <Field label="Boxes">
      <NumberInput bind:value={$boxes} min={1} max={99} decimals={0} />
    </Field>
    <p>{$weight == null ? "Enter a weight" : `Total: ${($weight * ($boxes ?? 0)).toFixed(1)} kg`}</p>
  </>;
}
```

## Erişilebilirlik ve klavye

Düz bir metin girdisidir; ekran okuyucu onu Field etiketiyle bir düzenleme alanı olarak okur. `inputmode` sayesinde
telefonlar sayısal ya da ondalıklı tuş takımı gösterir. Yazılan metin geçersizken alanda `aria-invalid="true"` olur
(`invalid` verildiğinde ya da Field'da hata varken de). ArrowUp / ArrowDown değeri adımlar; nişan alınacak döndürme
düğmeleri yoktur.

## Sık yapılan hatalar

- Değeri metin sanmak (`$n + 1`'in `"51"` vermesi): değer `number` ya da `null`'dır. Hesaptan önce `null` denetle.
- `scale` ile `step`'i saklanan birimde düşünmek: adım gösterilen birimdedir (PercentInput'ta `step={5}` %5'tir).
- `max`'tan büyük yazılan değerin yazarken sıkıştırılmasını beklemek: fazla rakam reddedilir; sıkıştırma çıkışta olur.
- Baştaki sıfırları olan kodları (`007`) NumberInput'ta saklamak: `7` sayısı saklanır. TextInput kullan.
- Bu sürümde `scale`'i (`1` dışında) `decimals` ile birlikte kullanmak: çıkıştaki ve ok tuşlarındaki yuvarlama yanlış
  birimde yapılır (`scale={100}` ve `decimals={2}` ile saklanan değer tam sayıya yuvarlanır). Düzeltilene kadar bu
  birleşimden kaçın; PercentInput'a bak.
