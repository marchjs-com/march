`dateField()` genel tarih maskesidir: gün, ay ve yıl uygulamanın dilinin sırasıyla yazılır ve yazarken denetlenir.
`march/mask`'teki `date()` ile aynı maskedir; bir form dosyası tüm maskelerini tek yerden alsın diye ön ayarların yanında
da dışa aktarılır.

## Ne zaman kullanılır

- Her tür tarih girişi (randevu, başlangıç tarihi): **dateField**.
- Doğum tarihi (gelecek olamaz, `bday` otomatik doldurma): **birthDate**.
- Kart son kullanma `AA/YY`: **cardExpiry**. Saat ya da tarih+saat: `march/mask`'ten `time()` / `dateTime()`.

## Nasıl çalışır

Seçenekler `DateMaskOptions`'ındır: `format` (D M Y harfleri, örn. `"DD.MM.YYYY"`; varsayılan dilin sırası), `locale`,
`min` ve `max` (ISO metin), `template` (ipucu harfleri), `autocomplete` ve `name`. Türkçe ipucu `GG.AA.YYYY`'dir.
Yazarken düzeltilir: 13. ay ve 31 Şubat reddedilir, gün ya da ayı başlatamayacak rakam başına sıfır alır (`4` → `04`),
29 Şubat için artık yıl gerekir. Yapıştırılan ISO metin (`2026-03-14`) hangi sırada olursa olsun okunur.

Ham değer rakamlardır (`"14032026"`); `maskValue="parsed"` ile değer ISO metin `"2026-03-14"`, alan tamamlanana kadar
`null`'dır. `check`, `min` / `max` karşısında "Too early" / "Too late" bildirir.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { dateField } from "march/mask/presets";

export function Booking() {
  let $start = "";
  return (
    <Field label="Başlangıç tarihi">
      <TextInput
        bind:value={$start}
        mask={dateField({ min: "2026-01-01", max: "2026-12-31" })}
        maskValue="parsed"
      />
    </Field>
  );
}
```

## Sık yapılan hatalar

- `min` / `max`'ı görüntü sırasında vermek; bunlar ISO'dur (`"2026-01-01"`).
- Modül düzeyinde bir kez çağırıp sonradan dil değişince uyum beklemek: sıra maske oluşturulurken okunur.
