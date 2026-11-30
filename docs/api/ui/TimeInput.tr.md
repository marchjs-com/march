`TimeInput` günün bir saati için alandır: açılış saati, toplantı başlangıcı, alarm, teslimat aralığı. Kişi rakamları
yazar, gerisini alan yapar: iki nokta kendiliğinden gelir, tek bir `7` `07` olur, saat 25 ya da dakika 75 gibi olmayan
saatler yazılamaz; sana gelen değer her zaman 24 saatlik `"HH:MM"` (saniyeyle `"HH:MM:SS"`) olur. `picker="clock"` ile
alanın yanındaki saat düğmesi Android'deki gibi bir saat kadranı açar: önce kadranda saati, sonra dakikayı seç.

## Ne zaman kullanılır

- Tek başına günün bir saati: **TimeInput**.
- Tarih ve saat birlikte (randevu): **DateTimeInput**; yalnız tarih: **DatePicker**.
- Günün saati değil bir süre (2 sa 30 dk): `march/mask/presets`'teki `duration()` maskeli bir TextInput ya da dakika
  cinsinden bir NumberInput.
- Birkaç sabit aralık arasından seçim (09:00, 12:00, 15:00): **Segmented** ya da **Select**.

## Nasıl çalışır

Alan, `march/mask`'in saat türüyle yönetilen, sayısal tuş takımlı (`inputmode="numeric"`) gerçek bir metin
`<input>`'udur; yazma her tarayıcıda ve dilde aynı çalışır.

- **Yazma.** Maske her konum için yalnız geçerli rakamları kabul eder; reddedilen tuş kısa bir sallanma verir
  (`motion`). Yer tutucu `--:--`'dır (saniyeyle `--:--:--`); `maskPlaceholder="eager"` yazarken tüm `__:__` şablonunu
  gösterir.
- **Değer.** `bind:value`, bir sinyal, `value` + `onChange` ya da denetimsiz başlangıç; varsayılan `""`. Değer yalnızca
  saat tamamlanınca yazılır, alan boşaltılınca `""` olur; yarım yazılmış saat alandan çıkılınca son değere geri döner.
  Dışarıdan gelen değişiklik alanda gösterilir.
- **Aralık.** `min` ve `max` (`"HH:MM"`) öğede öznitelik olarak kalır. Bunların dışındaki tamamlanmış saat yine yazılır
  ama alan yerel bir saat alanındaki gibi geçersiz işaretlenir (`aria-invalid`); kaydetmeden önce denetle.
- **Saniye.** `step`, yerel saat girdisindeki gibi saniye cinsindendir: 60'tan küçük bir adım (`1`) biçime saniye
  ekler; tam dakikalık bir adım (`900` = 15 dakika) saat kadranının dakikalarını o adıma oturtur.
- **Saat seçici.** `picker="clock"` alanı bir IconButton ve bir Popover ile birlikte `span.m-time-pick` içine alır.
  Kadran 24 saatlik düzende dışta 1–12'yi, içte 13–00'ı; 12 saatlik düzende ÖÖ / ÖS anahtarıyla 1–12'yi gösterir
  (`hour12`, varsayılanı dile göre). Saati seçmek kadranı dakikalara çevirir; bir dakika seçmek kadranı kapatır ve odağı
  alana geri verir. `min` / `max` dışındaki saatler soluktur ve seçilemez.

## Prop'lar

- `value` / `bind:value` — `"HH:MM"` ya da `"HH:MM:SS"`, varsayılan `""`; tamamlanmış bir saat yazılınca ya da
  seçilince veya alan boşaltılınca `onChange(value)`.
- `min`, `max` — `"HH:MM"` sınırları.
- `step` — saniye; 60'ın altı saniyeyi gösterir, tam dakikalar kadranı oturtur.
- `picker` — `"native"` (varsayılan: yalnız yazılan alan) ya da `"clock"` (alan ve saat kadranı).
- `hour12` — kadranı ÖÖ / ÖS ile 12 saatlik gösterir (varsayılanı `locale`'den).
- `locale` — kadranın 12 / 24 saat seçiminin ve ÖÖ / ÖS metinlerinin dili (varsayılan uygulamanın dili).
- `icon` — saat düğmesinde saat ikonu yerine içerik.
- `labels` — `{ choose, hours, minutes }`: düğmenin ve kadranın adı ("Choose time") ve kadranın iki kipinin adları.
- `maskPlaceholder` — `"lazy"` (varsayılan) ya da `"eager"`.
- `motion` — `false` reddedilen tuştaki sallanmayı kapatır; `(el) => …` işlevi kendi hareketini oynatır.
- Ortak denetim prop'ları: `id`, `name`, `disabled`, `readonly`, `required`, `invalid`, `describedby`, `aria-label`,
  `onFocus`, `onBlur`, `class`.

## Olaylar

Yukarıda anlatıldığı gibi `onChange(value)`; girdiden `onFocus` / `onBlur`.

## Örnek

```tsx
import { TimeInput, Field } from "march/ui";

function OpeningHours(props: { save: (h: { open: string; close: string }) => void }) {
  let $open = "09:00";
  let $close = "18:00";
  // a time outside min / max is written but marked invalid: check before saving
  const $ok = $open !== "" && $close !== "" && $open < $close;
  return <div>
    <Field label="Opens at"><TimeInput bind:value={$open} min="06:00" max="12:00" /></Field>
    {/* the clock dial, snapping to quarter hours */}
    <Field label="Closes at" error={$ok ? null : "Closing time must be after opening time"}>
      <TimeInput bind:value={$close} picker="clock" step={900} min="12:00" max="23:45"
        labels={{ choose: "Choose closing time" }} onBlur={() => { if ($ok) props.save({ open: $open, close: $close }); }} />
    </Field>
  </div>;
}
```

## Erişilebilirlik ve klavye

Girdi Field'ı ya da `aria-label` ile adlandırılır; ekran okuyucu her rakamı değil hataları duyar. Alanda Alt+↓,
`labels.choose` ile adlandırılan bir pencere olan saat kadranını açar. Kadran, değer metni saat olan bir kaydırıcıdır
(önce "Hours", sonra "Minutes"); ← → ↑ ↓ adım atar, Page Up / Down atlar (3 saat, 5 dakika), Home / End uçlara gider,
Enter dakikalara geçer ve sonra kapatır, Escape kapatıp alana döner. Kadranın üstündeki saat ve dakika parçaları onu
değiştiren aç/kapa düğmeleridir.

## Sık yapılan hatalar

- Tarayıcının yerel saat aracını beklemek: alan her zaman yazılan maskedir; seçici için `picker="clock"` kullan.
- Kişi yazarken değeri okumak: değer yalnız saat tamamlanınca değişir.
- `min` / `max`'ın kaydetmeyi engellemesine güvenmek: aralık dışı saat yazılır ve yalnız geçersiz işaretlenir.
- `step`'e dakika vermek: saniye cinsindendir (15 dakika için `900`).
