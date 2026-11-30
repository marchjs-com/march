`clampIso(iso, min, max)` bir ISO tarihini (`"2026-03-14"`) izin verilen bir aralıkta tutar: `min`'den önceki bir tarih
`min` olur, `max`'tan sonraki bir tarih `max` olur, diğerleri olduğu gibi geri döner. Calendar bunu klavye imlecini ve
gösterdiği ayı verdiğin `min` / `max` içinde tutmak için kullanır; aynı kuralı kendi tarih kodunda da uygulayabilmen için
dışa aktarılmıştır.

## Ne zaman kullanılır

- Başka bir yerden gelen bir tarihi (adres çubuğundaki parametre, kaydedilmiş bir filtre, "bugün") Calendar'a ya da
  DatePicker'a vermeden önce bir rezervasyon aralığının içinde tutman gerektiğinde.
- Bir tarihi kendi düğmelerinle ilerletiyorsun ("sonraki hafta") ve sonuç izin verilen aralıktan çıkmamalı.
- Bir tarihi *doğrulamak* (kullanıcıya aralık dışında olduğunu söylemek) için sıkıştırma yapma: karşılaştır ve hata
  göster; sıkıştırmak kullanıcının kastettiğini sessizce değiştirir.

## Nasıl çalışır

Karşılaştırma düz bir metin karşılaştırmasıdır. ISO tarihlerinde bu doğrudur, çünkü `"YYYY-MM-DD"` temsil ettiği
tarihlerle aynı sırada dizilir (dört haneli yıl, sıfırla doldurulmuş ay ve gün). Hiçbir şey ayrıştırılmaz; saat dilimi
ve yaz saati etkisi yoktur.

## Parametreler

- `iso` — aralıkta tutulacak tarih, `"YYYY-MM-DD"`.
- `min` — izin verilen en erken tarih; alt sınır yoksa `null` / `undefined`.
- `max` — izin verilen en geç tarih; üst sınır yoksa `null` / `undefined`.

## Dönüş değeri

Bir metin: `min`, `max` ya da `iso`. `min > max` ise (bozuk bir aralık) `min`'den önceki bir tarih yine `min` döner.

## Örnek

```ts
import { clampIso } from "march/ui";
import { todayIso, addDays } from "march/forms";

const today = todayIso();
const last = addDays(today, 30);
// a date read from the address bar may be anything: keep it inside the next 30 days
const start = clampIso(new URL(location.href).searchParams.get("day") ?? today, today, last);
```

## Sık yapılan hatalar

- `"14.03.2026"` gibi ISO olmayan bir metin ya da `Date` vermek: metin karşılaştırması o zaman anlamsız sonuç verir.
  Önce ayrıştır (DatePicker'ın `parseDate`'i) ve ISO sonucu sıkıştır.
- Yalnız tarihten oluşan sınırlara karşı tarih-saat (`"2026-03-14T10:00"`) vermek: `"2026-03-14T10:00" > "2026-03-14"`
  olduğundan son günde `max`'a sıkıştırılır. Önce ilk 10 karakteri al.
