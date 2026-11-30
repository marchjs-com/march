`addDays(iso, n)`, bir takvim tarihini tam gün sayısı kadar ileri ya da geri taşır. ISO metni olarak yazılmış bir tarih
(`"2026-11-30"`, `IsoDate` tipi) ve gün sayısı verirsiniz; geriye başka bir ISO metni alırsınız. March'ın tarih bileşenleri
(Calendar, DatePicker, Scheduler) tarihleri bu düz metin biçiminde saklar ve geçirir; bu metin üzerinde gün hesabı yapmanın
güvenli yolu budur.

## Ne zaman kullanılır

- Bir tarih metninde "yarın", "gelecek hafta", "30 gün önce": `addDays(today, 1)`, `addDays(d, 7)`, `addDays(d, -30)`.
- Ay ya da yıl için: `addMonths()` kullanın, çünkü ayların uzunluğu farklıdır. `addDays(d, 30)` "gelecek ay" demek değildir.
- Parçalardan tarih kurmak için: `isoOf(2026, 12, 25)`.
- Saat bilgisi içeren bir tarih için: `Date` nesnesi ya da bir zaman kütüphanesi kullanın; `addDays` yalnız takvim günlerini bilir.

## Parametreler

- `iso`: `"YYYY-MM-DD"` biçiminde tarih. Başka bir şey doğrulanmaz ve geçersiz ya da şaşırtıcı sonuç verir; metin
  kullanıcıdan geliyorsa önce kendiniz denetleyin.
- `n`: gün sayısı; negatif değer geriye gider; tam sayı kullanın.

## Dönüş değeri

Yeni bir ISO tarih metni. Girdi bir metin olduğundan asla değiştirilmez.

## Nasıl çalışır

Tarih UTC gece yarısına çevrilir, ayın günü kaydırılır ve sonuç `YYYY-MM-DD` olarak geri yazılır. UTC'de çalıştığı için yaz
saati uygulaması şaşırtmaz: saat değişiminin üzerinden bir gün eklemek yine bir sonraki takvim gününe iner; ay ve yıl
sınırları (artık günler dahil) doğru taşar.

## Örnek

```ts
import { addDays, todayIso } from "march/ui";

const today = todayIso();                 // e.g. "2026-11-30"
addDays(today, 1);                        // "2026-12-01"
addDays("2028-02-28", 1);                 // "2028-02-29" (leap year)
addDays("2026-01-01", -1);                // "2025-12-31"

// A due date two weeks from now, as the string a DatePicker expects
let $due = addDays(todayIso(), 14);
```

## Sık yapılan hatalar

- `Date` nesnesi ya da zaman damgası vermek; `"YYYY-MM-DD"` metni olmalıdır.
- "Bir ay sonra" için `addDays(d, 30)` kullanmak: `addMonths(d, 1)` kullanın.
- Saat bilgisinin korunmasını beklemek. Sonuç yalnız tarihtir.
