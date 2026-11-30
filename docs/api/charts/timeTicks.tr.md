`timeTicks(start, stop, count)`, zaman ekseninin etiketlerinin nereye konacağını seçer. Aralığı eşit parçalara bölmek
("13:47:21" gibi etiketler verirdi) yerine insanların tanıdığı anları seçer: tam saniyeler, dakikalar, saatler, gece
yarıları, pazartesiler, ayın ilk günü, yılın ilk günü.

## Ne zaman kullanılır

- Bir zaman aralığı üzerinde kendin çizdiğin eksen ya da ızgara için mantıklı çentik konumları istediğinde.
- `scaleTime(domain)` kullanıyorsan: onun `ticks(n)` işlevi bunu çağırır, genelde bedavaya gelir.
- Eksen sayı ya da kategoriyse: bunun yerine `niceTicks` / band ölçeği kullan.

## Nasıl çalışır

`stop − start` aralığını alır, sabit bir adım listesinde (1, 5, 15, 30 saniye; 1, 5, 15, 30 dakika; 1, 3, 6, 12 saat; 1, 2
gün; bir hafta; 1 ve 3 ay; 1 yıl) gezer ve en çok `count` çentik veren ilk adımı kullanır. Bundan büyük aralıklarda "güzel
sayı" kuralıyla seçilen tam sayıda yıl kullanır. Sonra o adımın `[start, stop]` içindeki her sınırını listeler:

- saniye, dakika, saat: adımın katları, yerel saatle sayılır (6 saatlik adım, saat dilimi UTC'den tam saat farklı olmasa
  bile yerel 00:00, 06:00… üzerine düşer);
- gün: yerel gece yarıları; 7 günlük adım **pazartesi** günlerinden başlar;
- ay ve çeyrek: ayın ilk günü, katlara hizalı (çeyrekler Ocak, Nisan, Temmuz, Ekim'de başlar);
- yıl: 1 Ocak, adıma hizalı.

Aralık dışındaki çentikler döndürülmez. Sonuç `count`'tan az olabilir; söz değil hedeftir. `stop`, `start`'tan büyük
değilse `[start]` döner (`start` sonlu değilse `[]`).

## Parametreler

- `start`, `stop` — aralık, `Date` ya da epoch milisaniye.
- `count` — istediğin en çok çentik sayısı (varsayılan 6).

## Dönüş değeri

Artan sıralı epoch milisaniye dizisi. Biçimlendirmez: `Intl.DateTimeFormat` ya da grafiğin çentik biçimini kullan.

## Örnek

```ts
import { timeTicks } from "march/charts";

const from = new Date(2026, 10, 1).getTime();
const to = new Date(2026, 11, 1).getTime();

// about 6 ticks across November: every Monday
const marks = timeTicks(from, to, 6);
const labels = marks.map((t) => new Date(t).toLocaleDateString("tr", { month: "short", day: "numeric" }));

// a one-hour range gives clean 15-minute marks
timeTicks(Date.now() - 36e5, Date.now(), 5);
```

## Sık yapılan hatalar

- Her aralık için tek sabit biçim kullanmak: "3 Kas" gibi etiket bir saatlik eksende yanlıştır. Biçimi adımdan (iki çentik
  arası) seç.
- İlk çentiğin `start`'a eşit olmasını beklemek: çentikler sınırdır; ilk çentik `start` ya da sonrasındaki ilk sınırdır.
- UTC varsaymak: gün ve daha büyük adımlar kullanıcının yerel saat dilimini izler.
