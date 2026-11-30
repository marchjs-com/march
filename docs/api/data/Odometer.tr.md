`Odometer`, bir sayıyı bir sıra sayı çarkı üzerinde gösterir: arabanın kilometre sayacı, su ya da elektrik sayacı,
ziyaretçi sayacı gibi. Her çark bir rakam taşır; değer değişince yalnızca rakamı değişen çarklar döner, sayı büyürken
yukarı, küçülürken aşağı. Tam sayı kısmı başına sıfırlar eklenerek sabit sayıda çarka tamamlanır ve sonuncuyu aşınca
başa döner (999999 → 000000), ondalık işaretinden sonra kesir çarkları gelir (klasik kırmızı çark) ve üç hazır görünüm
vardır: metal çarklar, ışıklı dijital ekran ve yaprak saat kartları.

## Ne zaman kullanılır

- Hep artan ve elle tutulur hissettirmesi gereken bir toplam: mesafe, enerji, ziyaretçi, indirme: **Odometer**.
- Bir cümle ya da kart içinde, çarksız ama değişince canlanan bir sayı: **CountRoll** (Odometer, çark çerçevesindeki
  CountRoll'dur).
- Yaprak kartlarda saat: **FlipClock** (Odometer'ın `"flip"` görünümü üzerine kuruludur). Kanatlı tabelada harfler:
  **SplitFlap**.
- Bir hedefle bir bakışta karşılaştırılan sayı: **StatTile** ya da **Gauge**.

## Nasıl çalışır

`Odometer` bir kez çalışır ve çarkları ve isteğe bağlı birimi taşıyan bir `<span class="m-odo">` döndürür.

- **Rakamlar.** `drumText` değeri çark metnine çevirir: mutlak değer, başı sıfırlarla doldurulmuş `digits` tam sayı
  çarkı (yüksek basamaklar gerçek sayaçtaki gibi atılır), yerel ondalık işareti, sonra `decimals` kesir çarkı. Kesir
  kesilir, asla yukarı yuvarlanmaz: tek ondalık çarkta 12,99, 12,9 gösterir; çünkü bir çark onda biri ancak geçildikten
  sonra gösterir.
- **İşaret.** Negatif sayının çarklardan önce bir "−" işareti olur; bu bir çark değildir.
- **Hareket.** Çarklar hareket motorundaki bir CountRoll'dur. Değişen her çark `duration` ms döner, çarklar `stagger`
  ms arayla başlar ve dönüşün ortasında gelen değişiklik görünen rakamdan devam eder. `motion={false}` ya da
  azaltılmış hareket rakamları hemen değiştirir.
- **Canlı prop'lar.** `value`, `digits`, `decimals`, `unit`, `variant`, `size`, `frame`, `color` ve `label` sinyal
  olabilir. Çark sayısı değişince aynı değer dönmeden yeniden çizilir.

## Prop'lar

- `value` — sayı (zorunlu; canlı). `null` ya da sonlu olmayan sayı 0 gösterir.
- `digits` — tam sayı çarkları, en fazla 15. Varsayılan 6.
- `decimals` — ondalık işaretinden sonraki kesir çarkları, 0–6. Varsayılan 0. Kilometre sayacının onda birleri gibi
  kırmızı çizilir (varsayılan); `color` verilirse onların rengi olur.
- `unit` — çarklardan sonra metin ya da düğüm (`"km"`, `"kWh"`); yoksa `false`, `null` ya da `""`.
- `variant` — `"mechanical"` (varsayılan, metal çarklar), `"digital"` (ışıklı ekran) ya da `"flip"` (yaprak kartlar).
- `size` — `"sm"`, `"md"` (varsayılan), `"lg"` ya da px cinsinden çark yüksekliği.
- `color` — `"digital"` görünümdeki ışıklı rakamların ve her görünümde kesir çarklarının tema renk belirteci. Varsayılan:
  rakamlar için vurgu rengi, kesir çarkları için kırmızı.
- `frame` — çarkların çevresindeki çerçeve. Varsayılan true; `false` çıplak çarkları gösterir.
- `duration` — bir çarkın ms cinsinden dönme süresi. Varsayılan 600 (mechanical), 260 (digital), 420 (flip).
- `stagger` — komşu çarklar arasındaki gecikme, ms. Varsayılan 40.
- `spoken` — ekran okuyucular için `(n) => metin` ("12.345,6 kilometre"). Varsayılan: sayfanın dilinde, `decimals`'a
  göre kesilmiş sayı ve birim.
- `motion` — `false` / `"none"`: dönme yok.
- `label` — erişilebilir ad. Varsayılan "Odometer".
- `class` — köke eklenen sınıflar.

## Örnek

```tsx
import { Odometer } from "march/data";
import { onCleanup } from "march";

function EnergyMeter(props: { readKwh: () => Promise<number> }) {
  let $kwh = 0;
  // poll the meter every 5 seconds; the drums roll to each new reading
  const timer = setInterval(async () => { $kwh = await props.readKwh(); }, 5000);
  onCleanup(() => clearInterval(timer));

  return <Odometer
    value={$kwh}
    digits={5}
    decimals={2}
    unit="kWh"
    variant="digital"
    color="success"
    label="Energy used"
    spoken={(n) => `${n.toFixed(2)} kilowatt hours`}
  />;
}
```

## Erişilebilirlik ve klavye

Sayaç, sayfanın dilinde "<label>: <değer> <birim>" adını taşıyan bir `role="img"`'dir; örneğin "Odometer: 12.345,6
km". Çarklar, işaret ve birim ekran okuyuculardan gizlidir; sayı rakam rakam değil bir kez okunur. Odak almaz, klavye
etkileşimi yoktur. Azaltılmış harekette rakamlar dönmeden değişir.

## Sık yapılan hatalar

- Değer için çok az `digits` vermek: yüksek basamaklar atılır (6 çarkta 1.234.567, 234567 gösterir), gerçek sayaçtaki
  gibi. Yeterli çark ver.
- Yuvarlama beklemek: tek kesir çarkında 9,96, 10,0 değil 9,9 gösterir.
- `color`'ın kesir çarklarını kırmızı bırakacağını sanmak: verilen renk onlara da ulaşır; `color` yoksa kırmızı kalırlar.
- Değeri saniyede pek çok kez güncellemek: her değişiklik bir dönüş başlatır. Hızlı kaynakları seyrelt ya da `motion`'ı
  kapat.
