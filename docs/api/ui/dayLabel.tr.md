`dayLabel(value, now?)`, bir tarihi sohbetin gün ayracında gösterdiği söze çevirir: "Today", "Yesterday" ya da başka
günler için etkin dilin `medium` biçimindeki tarih. `ChatThread` her günü etiketlemek için bunu kullanır; kendi
listelerin (etkinlik akışı, bildirim merkezi, özel bir `days` çizicisi) tam aynı ifadeyi kullanabilsin diye dışa açıktır.

## Parametreler

- `value` — bir `Date`, ISO metni ya da milisaniye cinsinden zaman damgası. `new Date(value)`'a verilir.
- `now` — "bugün" sayılan an; varsayılan `new Date()`. İşlevi test etmek ya da bir listeyi sabit bir zamana göre
  çizmek için ver.

## Dönüş değeri

Bir metin. Karşılaştırma 24 saatlik uzaklığa göre değil, **yerel saat dilimindeki takvim gününe** göre yapılır: dün
23:50 on dakika önce olsa bile "Yesterday"dir. "Today" ve "Yesterday" March'ın çeviri işlevinden (`t`) geçer, etkin dile
uyar; başka her gün `date` borusuyla (`medium`) biçimlenir, o da yerel ayara uyar.

## Örnek

```ts
import { dayLabel } from "march/ui";

dayLabel(Date.now()); // "Today"
dayLabel(new Date(Date.now() - 86_400_000)); // "Yesterday"
dayLabel("2026-03-04T10:00:00Z"); // e.g. "Mar 4, 2026" (depends on the locale)

// A custom separator for ChatThread that keeps the same wording and adds the weekday
<ChatThread messages={$messages} days={(date) => `${dayLabel(date)} · ${date.toLocaleDateString(undefined, { weekday: "long" })}`} />;
```

## Sık yapılan hatalar

- Bir kez çağırıp metni saklamak: "Today" yalnız bugün doğrudur. Metnin çizildiği yerde çağır.
- "Tomorrow" ya da "Last week" beklemek: yalnız bugün, dün ve geri kalan her şey vardır. Daha çok durum gerekiyorsa
  kendi işlevini yaz.
- `"2026-03-04"` gibi yalnız tarih içeren bir metin vermek: JavaScript bunu UTC gece yarısı sayar; UTC'nin batısındaki
  saat dilimlerinde bir önceki yerel güne düşebilir.
