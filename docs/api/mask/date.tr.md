`date(options?)`, tarih ve saat için bir maske kurar; kişi yazarken her alanı denetler. 13. ay reddedilir, `31.02`
reddedilir, gün alanındaki tek bir `4` `04` olur, dakika 59'da durur. Bağladığınız değer bir ISO metnidir
(`"2026-03-14"`), böylece verileriniz tarihin nasıl gösterildiğine bağlı olmaz. Varsayılan sıra dile uyar: Türkçede
`DD.MM.YYYY`, ABD İngilizcesinde `MM/DD/YYYY`, Japoncada `YYYY/MM/DD`.

## Ne zaman kullanılır

- Formda elle yazılan tarih ya da saat: **date** (yalnız saat ve tarih+saat için `time()` ile `dateTime()` kısayollar).
- Takvimden seçmek: tarih seçici bileşenler; onlar ve bu maske aynı ISO değerleri paylaşır.
- Kayıtlı tarihi tabloda göstermek: `formatMask(iso, date())` biçimlendirir (ISO metni her sırada okunur).

## Parametreler

- `format` — alan sırası ve genişliği: `D` gün, `M` ay, `Y` yıl, `H` saat (24), `m` dakika, `s` saniye; aralarına
  istediğiniz ayraç: `"DD.MM.YYYY"`, `"YYYY-MM-DD"`, `"HH:mm"`, `"DD/MM/YYYY HH:mm"`. Varsayılan: dilin sırası
  (`dateFormatOf`). İki harfli alanlar sıfırla tamamlanır; `YYYY` dört rakam alır.
- `locale` — varsayılan sırayı ve ipucu harflerini belirler (`"tr"` `GG.AA.YYYY`, `"de"` `TT.MM.JJJJ` gösterir).
  Varsayılan: uygulama dili.
- `min`, `max` — ISO sınırları (`"2026-01-01"`, `"08:00"`). Aralık dışında `check` "Too early" / "Too late" döndürür
  (March i18n `t` ile çevrilir). ISO metni olarak karşılaştırılır; yazarken zorlanmaz.
- `template` — dilin harfleri istenmiyorsa ipucu ve yer tutucu metni, konum başına bir karakter.
- `autocomplete` — `"bday"`, `"cc-exp"`…. `name` — maskenin adı.

## Nasıl çalışır

Maske, `accept` işlevi o ana kadarki rakamları doğrulayan bir `pattern`'dir. `check` tamamlanmış değerlerde çalışır;
olanaksız değer için "Enter a valid date" / "Enter a valid time" verir. `inputmode` `"numeric"`, yön `"ltr"`'dir. Ham
değer alanların rakamlarıdır; `toValue` ISO metni verir (tamamlanana dek `null`): `"2026-03-14"`, `"09:30"` ya da iki
parça varsa `"2026-03-14T09:30"`. `fromValue` alanı ayarlamak için bu ISO metinlerini kabul eder.

## Örnek

```tsx
import { date, time } from "march/mask";
import { TextInput } from "march/ui";

function Booking() {
  let $day = "";      // "2026-03-14" once the field is complete
  let $at = "";
  return <form>
    {/* maskValue="parsed" binds the ISO value instead of the typed digits */}
    <TextInput aria-label="Date" bind:value={$day} mask={date({ min: "2026-01-01" })} maskValue="parsed" maskPlaceholder="eager" />
    <TextInput aria-label="Time" bind:value={$at} mask={time()} maskValue="parsed" />
  </form>;
}
```

## Sık yapılan hatalar

- Ay için `mm`, dakika için `MM` yazmak: ay `M`, dakika küçük harf `m`'dir.
- `min` / `max`'ın yazmayı engelleyeceğini sanmak: yalnız tamamlanmış değer için hata iletisi üretirler.
- Ham değeri bağlayıp tarih sanmak: ham değer rakamlardır (`DD.MM.YYYY` için `"14032026"`); `parsed` bağlayın.
