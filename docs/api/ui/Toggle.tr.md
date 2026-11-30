`Toggle`, hemen etkili olan bir ayar için aç / kapa anahtarıdır: bildirimler açık, koyu tema, bir özellik bayrağı,
"arşivlenenleri göster". Açıkken başparmağı satır sonu yönüne kayan (sağdan sola sayfalarda aynalanır) ve izi renk
token'ını alan bir `<button role="switch">` çizer; bunu metniyle birlikte bir `<label>` içine alır, böylece metne
tıklamak da onu çevirir. `tristate` kipi, ayarlanmamışın kapalıdan farklı olduğu ayarlar için üçüncü bir "ayarlanmamış"
konum ekler.

## Ne zaman kullanılır

- Çevrildiği an uygulanan bir ayar: **Toggle**.
- Sonradan Kaydet ya da Gönder düğmesiyle onaylanan bir seçim (koşulları kabul et, dışa aktarıma ekle): **Checkbox**;
  insanlar anahtarı "bu şimdi oluyor" diye okur.
- Bir listede birkaç aç / kapa seçeneği: bir **CheckboxGroup** ya da ayarlar listesinde her satıra bir Toggle.
- Birkaç durumdan biri (Kapalı / Düşük / Yüksek): **Segmented** ya da **RadioGroup**.
- Basılı kalan bir araç çubuğu düğmesi (Kalın): `pressed`'li bir **Button**.

## Nasıl çalışır

Bileşen bir kez çalışır ve anahtar düğmesini ve verildiyse etiket metnini tutan bir `label.m-switch-wrap` döndürür.

- **Değer.** `bind:value`, bir sinyal, `value` + `onChange` ya da denetimsiz başlangıç. Varsayılan `false`; `tristate`
  ile `null`. Bir tıklama (ya da düğmenin tıklamaya çevirdiği Boşluk / Enter) sonraki değeri yazar ve
  `onChange(next)`'i çağırır.
- **İki durum.** `aria-checked="true"` / `"false"` ile `role="switch"`; her tıklama boolean'ı çevirir.
- **Üç durum** (`tristate`). Ekran okuyucularda üç durumlu anahtar yoktur; bu yüzden düğme `role="checkbox"` olur:
  `null`'ken `aria-checked="mixed"` ve başparmak ortada. Tıklamalar ayarlanmamış → açık → kapalı → ayarlanmamış
  döngüsünü izler.
- `disabled` ve `readonly` ikisi de düğmeyi devre dışı bırakır.
- Bir `<Field>` içinde düğme alanın id'sini ve `aria-describedby`'ını alır; çoğunlukla Toggle, Field yerine kendi
  `label`'ını taşır.

## Prop'lar

- `value` / `bind:value` — `boolean` (`tristate` ile `boolean | null`).
- `onChange` — `(value) => void`.
- `label` — anahtarın yanındaki metin ya da düğüm; `label` verilmezse `children` kullanılır.
- `tristate` — açık / kapalı / ayarlanmamış.
- `disabled`, `readonly` — tıklanamaz.
- Ortak denetim prop'ları: `id`, `name`, `required`, `invalid`, `describedby`, `aria-label`, `onFocus`, `onBlur`,
  `class` (saran etikete). "Açık" izin rengi `m:color`'dan gelir.

## Olaylar

Her tıklamadan ya da Boşluk / Enter basışından sonra `onChange(value)`.

## Örnek

```tsx
import { Toggle } from "march/ui";

function NotificationSettings(props: { save: (key: string, on: boolean | null) => void }) {
  let $push = true;
  let $digest = false;
  // null = follow the workspace default, true / false = override it
  let $sound: boolean | null = null;
  return <ul class="settings">
    <li><Toggle bind:value={$push} label="Push notifications" onChange={(v) => props.save("push", v)} /></li>
    <li><Toggle bind:value={$digest} disabled={!$push} onChange={(v) => props.save("digest", v)}>
      Daily digest <small>sent at 08:00</small>
    </Toggle></li>
    <li><Toggle bind:value={$sound} tristate label={$sound === null ? "Sound (workspace default)" : "Sound"}
      onChange={(v) => props.save("sound", v)} /></li>
  </ul>;
}
```

## Erişilebilirlik ve klavye

`role="switch"` ve `aria-checked` taşıyan yerel bir `<button>`: Tab odaklar, Boşluk ya da Enter çevirir, ekran okuyucu
onu etiketiyle birlikte "açık" ya da "kapalı" bir anahtar olarak duyurur (saran `<label>` onu adlandırır). `tristate`
ile "karışık" olabilen bir onay kutusu olarak duyurulur. Görünür metin yoksa `aria-label` ver.

## Sık yapılan hatalar

- Sonradan kaydedilen bir formda Toggle kullanmak: insanlar değişikliğin hemen uygulanmasını bekler; orada Checkbox
  kullan.
- Etiketi bileşenin dışında kardeş olarak yazmak: artık tıklanamaz ve anahtara bağlı değildir; `label` ya da children
  ver.
- `tristate` olmadan `null` beklemek: iki durumlu Toggle `null`'ı kapalı sayar ve sonraki tıklamada `true` yazar.
- Durumu söylemek için etiket metnini değiştirmek ("Açık" / "Kapalı"): anahtar durumunu zaten duyurur; ayarı adlandır.
