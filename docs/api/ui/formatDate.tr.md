`formatDate(iso, locale?)` bir ISO tarihini (`"2026-03-14"`) o dili konuşan birinin yazacağı sayısal metne çevirir:
Almancada `14.03.2026`, Amerikan İngilizcesinde `03/14/2026`, Türkçede `14.03.2026`. DatePicker'ın alanında gösterdiği
biçimle aynıdır; bir özet satırı, bir CSV dışa aktarımı ya da bir test tarihleri tam alanın yazdığı gibi yazabilsin diye
dışa aktarılmıştır. Tersi `parseDate`'tir.

## Ne zaman kullanılır

- Saklanan bir tarihi DatePicker'larının kullandığı sayısal biçimde göstermek (gönderim öncesi gözden geçirme adımı,
  tablo hücresi).
- Kullanıcının düzenleyeceği ve DatePicker'ın ya da `parseDate`'in okuyacağı bir metin alanını ya da pano kopyasını
  önceden doldurmak.
- Okunaklı tarihler için ("14 Mart 2026", "Cumartesi") `Intl.DateTimeFormat`'ı ya da tarih borularını kullan; bu işlev
  bilerek sayısaldır.

## Nasıl çalışır

Girdi `YYYY-MM-DD` biçiminde bir metinse `Intl.DateTimeFormat(locale, { year: "numeric", month: "2-digit", day:
"2-digit", timeZone: "UTC" })` ile biçimlenir. Tarih UTC gece yarısı olarak okunur ve UTC'de biçimlenir; böylece gün
kullanıcının saat dilimiyle kaymaz. Biçimleyiciler dile göre önbelleğe alınır. Başka her şey (`Date`, `null`, tarih-saat
metni, `"14.03.2026"`) boş metin döndürür; asla hata fırlatmaz.

## Parametreler

- `iso` — `"YYYY-MM-DD"` biçiminde tarih. Başka her değer `""` verir.
- `loc` — bir BCP 47 dil kodu (`"de"`, `"en-US"`, `"tr"`). Verilmezse çalışma ortamının varsayılan dili kullanılır
  (March'ın uygulama dili değil; onun için `locale()` ver). Bozuk bir dil etiketi İngilizceye düşer.

## Dönüş değeri

Dilin sırası ve ayraçlarıyla sayısal tarih metni ya da `""`.

## Örnek

```tsx
import { formatDate } from "march/ui";
import { locale } from "march";

function Review(props: { start: string | null; end: string | null }) {
  // the same text the DatePickers on the previous step showed
  return <dl>
    <dt>From</dt><dd>{formatDate(props.start, locale()) || "—"}</dd>
    <dt>To</dt><dd>{formatDate(props.end, locale()) || "—"}</dd>
  </dl>;
}
```

## Sık yapılan hatalar

- `Date` ya da `new Date().toISOString()` vermek: yalnızca `YYYY-MM-DD` kabul edilir; önce kes (`.slice(0, 10)`, bu
  UTC günüdür) ya da yerel gün için `march/forms`'tan `todayIso()` kullan.
- Dili unutmak: verilmezse tarayıcının varsayılanı kullanılır; bu, uygulamanın gösterdiği dilden farklı olabilir.
