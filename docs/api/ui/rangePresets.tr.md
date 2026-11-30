`rangePresets(today?)`, DateRangePicker'ın varsayılan olarak gösterdiği hazır dönemlerin listesini döndürür: Today, Last 7
days, Last 30 days, Last 90 days ve This month. Her öğe, aralığı verdiğin `today`'den hesaplanan bir `RangePreset`'tir
(`{ id, label, range }`). Hazır aralıkları kendi listene başlangıç olarak almak istediğinde çağır: "Dün" ekle, "Last 90
days"i çıkar ya da sırayı değiştir; sonucu `<DateRangePicker presets={…} />`'e ver.

## Ne zaman kullanılır

- DateRangePicker'ın varsayılan hazır aralıklarını genişletmek ya da kırpmak.
- Aynı dönemleri seçicinin dışında hesaplamak (seçiciye dokunulmadan "son 30 gün"ü yükleyen bir pano, aynı sınırlarla
  bir sunucu sorgusu).
- Varsayılanlar tam istediğinse çağırma: DateRangePicker onları kendisi kullanır.

## Nasıl çalışır

Tüm aralıklar `today`'de biter ve iki ucu da kapsar; ISO metinleri üzerinde UTC gün hesabıyla kurulur (saat dilimi
kayması olmaz):

| id | label | from | to |
|---|---|---|---|
| `today` | Today | bugün | bugün |
| `7d` | Last 7 days | bugün − 6 | bugün |
| `30d` | Last 30 days | bugün − 29 | bugün |
| `90d` | Last 90 days | bugün − 89 | bugün |
| `month` | This month | bugünün ayının 1'i | bugün |

Etiketler liste kurulurken March'ın `t` işlevinden geçer; böylece geçerli uygulama diline çevrilmiş olurlar. İşlev her
çağrıda yeni bir dizi döndürür; hiçbir şey önbelleğe alınmaz.

## Parametreler

- `today` — `"YYYY-MM-DD"` biçiminde referans günü. Varsayılan: `todayIso()`, geçerli yerel tarih.

## Dönüş değeri

`RangePreset[]`: yukarıdaki her dönem için `{ id: string; label: string; range: { from: IsoDate; to: IsoDate } }`.

## Örnek

```tsx
import { DateRangePicker, rangePresets } from "march/ui";
import { todayIso, addDays } from "march/forms";

const today = todayIso();
// keep the short periods, add "Yesterday" at the start
const presets = [
  { id: "yesterday", label: "Yesterday", range: { from: addDays(today, -1), to: addDays(today, -1) } },
  ...rangePresets(today).filter((p) => p.id !== "90d"),
];

function Filter() {
  let $range = presets.find((p) => p.id === "30d")!.range;
  return <DateRangePicker bind:value={$range} presets={presets} />;
}
```

## Sık yapılan hatalar

- Uzun süre açık kalan bir uygulamada listeyi modül yüklenirken bir kez kurmak: "bugün" o anda donar. Kullanıldığı yerde
  kur ya da DateRangePicker'a `today` verip varsayılanları onun kurmasına izin ver.
- "This month"un ayın sonuna kadar gitmesini beklemek: `today`'de durur.
