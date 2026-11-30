`firstDayOf(locale)`, verilen bir dil ya da bölgede takvim haftasının **hangi günle başladığını** sayı olarak döndürür:
`0` Pazar, `1` Pazartesi … `6` Cumartesi. Türkiye, Almanya ve Avrupa'nın çoğu Pazartesi ile (`1`), ABD Pazar ile (`0`),
bazı Orta Doğu ülkeleri Cumartesi ile (`6`) başlar. Calendar, DatePicker ve Scheduler bunu kullanır; böylece hafta,
o yerel ayardaki insanların beklediği gibi görünür.

## Ne zaman kullanılır

- Kendi hafta ya da ay ızgaranızı kurarken: sonucu `dayGridKey`'e ve satır mantığınıza `firstDay` olarak geçirin.
- Kararı yerel ayara bırakmak için: `firstDayOf(locale())`. Kararı uygulama verecekse istediğiniz sayıyı doğrudan yazın.
- Gün adları için: `Intl.DateTimeFormat` ile biçimlendirin; bu fonksiyon yalnız başlangıç sırasını verir.

## Parametreler

- `loc`: `"tr"`, `"en-US"`, `"de-DE"`, `"ar-EG"` gibi bir BCP 47 dil etiketi. Bölge önemlidir: `"en-US"` Pazar'la,
  `"en-GB"` Pazartesi ile başlar.

## Dönüş değeri

0 ile 6 arasında bir sayı (0 = Pazar). Tarayıcının kendi hafta bilgisini kullanır (`Intl.Locale` `getWeekInfo()` ya da
`weekInfo`). Tarayıcıda yoksa (eski motorlar) ya da etiket geçersizse **Pazartesi (1)** değerine düşer. Bölgesiz bir dilin
(`"en"`) tarayıcının o dil için tahminini izlediğini, bunun kullanıcılarınızın ülkesiyle uyuşmayabileceğini unutmayın;
biliyorsanız tam etiketi verin.

## Örnek

```ts
import { firstDayOf } from "march/ui";

firstDayOf("tr");      // 1 (Monday)
firstDayOf("en-US");   // 0 (Sunday)
firstDayOf("ar-EG");   // 6 (Saturday)
firstDayOf("??");      // 1: invalid tag, falls back to Monday

// Order weekday columns starting at the locale's first day
const first = firstDayOf("tr");
const order = Array.from({ length: 7 }, (_, i) => (first + i) % 7);   // [1, 2, 3, 4, 5, 6, 0]
```

## Sık yapılan hatalar

- Sonucu 1-7 olarak (ISO: Pazartesi = 1 … Pazar = 7) saymak: burada Pazar 0'dır; `Date.getDay()` ile aynıdır.
- `"Turkish"` gibi bir dil adı vermek: dil etiketi olmalıdır.
- Izgaranın her hücresi için çağırmak; bir kez çağırıp sayıyı yeniden kullanın.
