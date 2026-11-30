`lttb`, uzun bir seriyi çizginin görünüşünü değiştirmeden birkaç yüz noktaya indirir. 100.000 örneklik bir çizgi grafiği,
ekranda piksel sayısından fazla nokta gösteremez; hepsini çizmek sayfayı yalnızca yavaşlatır. `lttb` (Largest Triangle Three
Buckets, Steinarsson 2013) görsel olarak önemli noktaları seçer: tepeler, çukurlar ve dönüm noktaları kalır, düz kısımlar
seyrelir.

## Ne zaman kullanılır

- Binlerce noktalı, çizgi ya da alan olarak çizilen zaman serileri (sensör verisi, fiyatlar, günlükler): yatay piksel başına
  iki-dört noktaya ya da daha azına indirin.
- Sayısal olarak toplulaştırmanız gereken veri (toplam, ortalama): `lttb` ortalama almaz, seçer; kendi kovalarınızı kullanın.
- Çubuk grafikler: çubuklar her değeri temsil eder; seyreltme veriyi gizler.

## Nasıl çalışır

Noktalar (x'e göre sıralı) ilk ve son nokta arasında `threshold - 2` kovaya bölünür. Her kovada, daha önce tutulan nokta ve bir
sonraki kovanın ortalamasıyla en büyük üçgeni oluşturan nokta tutulur; yani çizgiyi en çok bükeni. İlk ve son nokta her zaman
tutulur.

Sonuç, girdideki aynı öğe nesnelerini (kopya değil, referans) özgün sırayla içerir; kendi alanlarınız (zaman damgaları,
etiketler) yerinde kalır. `threshold` 3'ten küçükse ya da nokta sayısından küçük değilse girdinin kopyası değişmeden döner.

Noktalar `[x, y]` çiftleri ya da `{ x, y }` nesneleri olabilir; başka bir biçim için `getX` ve `getY` verin.

## Parametreler

- `points` — x'e göre sıralı seri.
- `threshold` — istenen nokta sayısı (3 ya da daha fazla).
- `getX`, `getY` — erişiciler (varsayılan `p[0]` / `p.x` ve `p[1]` / `p.y`).

## Dönüş değeri

Özgün öğelerden en fazla `threshold` tanesini içeren yeni bir dizi.

## Örnek

```ts
import { lttb } from "march/charts";

type Sample = { at: number; temp: number };
const samples: Sample[] = Array.from({ length: 50_000 }, (_, i) => ({ at: i * 1000, temp: 20 + Math.sin(i / 300) * 5 + Math.random() }));

// 600 pixels wide: keep 600 points; the others add nothing visible
const shown = lttb(samples, 600, (s) => s.at, (s) => s.temp);
console.log(shown.length); // 600
```

## Sık yapılan hatalar

- x'e göre sırasız veri: kovalar dizideki konuma göredir, sonuç anlamsız olur.
- `null` boşluklu veriye uygulamak: boşluklar anlaşılmaz; seriyi önce temizleyin ya da bölün.
- İpucu balonu ya da tablo için seyreltmek: orada tam veriyi kullanın.
