`AnalogClock`, akrebi, yelkovanı ve saniye ibresi olan 12 saatlik bir saat yüzü çizer: duvar saati ya da kol saati
gibi. Prop vermezsen cihazın saatini gösterir ve saniyede bir tıklar. Bir IANA `timeZone` ile başka bir şehrin saatini
gösterebilir ya da kendi zaman kaynağınla (bir Date, bir zaman damgası ya da bunları tutan bir sinyal) bir toplantı
saati, bir tekrar oynatma ya da bir benzetim için sürebilirsin. Saniye ibresi ya kuvars saatlerdeki gibi saniyede bir
küçük bir yayla atlar ya da kesintisiz süzülür.

## Ne zaman kullanılır

- İbrelerin açısından okunan bir saat: dünya saatleri satırı, ofis ya da rezervasyon panosu, süs amaçlı saat yüzü:
  **AnalogClock**.
- Rakamlarla, dönen kartlarla okunan saat: **FlipClock**. Bir cümle içinde düz metin saat: kadran çizmek yerine bir
  Date'i `Intl` ile (ya da March'ın zaman pipe'larıyla) biçimlendir.
- Başlat / durdur denetimli geri sayım ya da geçen süre: saat yüzü değil, kronometre ya da zamanlayıcı bileşeni.
- Kadranda başka bir değer: AnalogClock'un üzerine kurulduğu **Gauge**.

## Nasıl çalışır

AnalogClock, saat 12'den başlayan ve dönen (0–60) 360° ölçekli, üç Gauge `needles` ibreli bir Gauge'dur. Saat, zamanı
ibre değerlerine çevirir ve ritmi tutar.

- **Zaman.** Her vuruşta `time`'ı (yoksa `new Date()`) okur ve `timeZone`'da (`Intl` ile) saat, dakika ve saniyeye
  ayırır. `time` olarak verilen düz bir işlev her vuruşta yeniden okunur; bir sinyal ayrıca değiştiğinde de saati
  günceller.
- **Ritim.** Ortak bir zamanlayıcı her tam saniyede, yalnızca saat ekrandayken çalışır (ekran dışındaki saat hiçbir
  şey harcamaz). `seconds="smooth"` ile görünürken her animasyon karesinde de yeniden çizer.
- **İbreler.** Akrep ve yelkovan yaysız hareket eder; saniye ibresi her tıkta yaylanır (`"tick"`) ya da her karede
  yeniden çizilir (`"smooth"`). Her ibre kesintisiz tutulur; 12'yi geçmek ya da saati geri almak geriye doğru tam tur
  attırmaz, kısa yoldan gider.
- `motion={false}` ya da azaltılmış hareket: yay yoktur ve süzülen saniye ibresi onun yerine tıklar.
- Saat kaldırılınca zamanlayıcı ve kare döngüsü de durur.

## Prop'lar

- `time` — zaman kaynağın: bir Date, ms cinsinden zaman damgası ya da bunların erişimcisi / sinyali. Varsayılan:
  sistem saati.
- `timeZone` — IANA dilimi (`"Europe/Istanbul"`, `"Asia/Tokyo"`). Varsayılan: cihazın dilimi.
- `seconds` — `"tick"` (varsayılan), `"smooth"` ya da `false` (saniye ibresi yok).
- `numerals` — `"arabic"` (1–12, varsayılan), `"roman"` (I–XII), `"quarters"` (yalnız 12, 3, 6, 9), `"none"` ya da
  kendi `(hour) => metin` işlevin (hour 1–12).
- `hands` — her ibrenin görünümü ya da çıkarmak için `false`: Gauge ibre alanlarıyla (`length`, `width`, `tip`,
  `tail`, `color`, `class`) `{ hour, minute, second }`.
- `caption` — kadrandaki metin (bir şehir, bir marka); `false` ya da hiçbir şey: yok.
- `readout` — `(date) => düğüm`: göbeğin altında küçük bir pencere (tarih, dijital saat). Varsayılan: yok.
- `color` — saniye ibresinin tema renk belirteci. Varsayılan `"danger"`.
- `size` — px cinsinden genişlik. Varsayılan 220.
- `parts` — parçaları kapat: `face`, `ticks`, `numbers`, `hub`, `glass`, `caption`. Bir kez okunur.
- `motion` — `false` / `"none"`: ibreler atlar.
- `label` — okunan saatten önceki erişilebilir ad. Varsayılan "Clock".
- `class` — köke eklenen sınıf (kök: `m-clock`, ayrıca `m-clock-tick`, `m-clock-smooth` ya da `m-clock-none`).

## Olaylar

- `onTick(date)` — saat ekrandayken saniyede bir, gösterilen zamanla çağrılır.

## Örnek

```tsx
import { AnalogClock } from "march/data";
import { For } from "march";

const cities = [
  { name: "Istanbul", zone: "Europe/Istanbul" },
  { name: "London", zone: "Europe/London" },
  { name: "Tokyo", zone: "Asia/Tokyo" },
];

function WorldClocks() {
  return <div class="clock-row">
    <For each={cities} key="zone">{(c) =>
      // each clock shows its own zone; the label makes the spoken name "Tokyo: 9:41 PM"
      <AnalogClock timeZone={c().zone} caption={c().name} label={c().name} seconds="smooth" size={160} />
    }</For>
  </div>;
}
```

## Erişilebilirlik ve klavye

Kök, "<label>: <saat>" adını taşıyan bir `role="img"`'dir; örneğin sayfanın dilinde ve saatin diliminde "Clock: 15:45".
Ad dakikada bir değişir, hiçbir zaman saniyede bir değil; kadran ve ibreler ekran okuyuculardan gizlidir. Saat odak
almaz, klavye etkileşimi yoktur. Azaltılmış harekette ibreler atlar ama zaman doğru kalır.

## Sık yapılan hatalar

- `time={new Date()}` verip saatin işlemesini beklemek: sabit bir Date sabit bir saat gösterir. Canlı saat için
  `time`'ı hiç verme ya da bir işlev veya sinyal ver.
- `timeZone`'a şehir adı yazmak (`"Tokyo"`): IANA kimliği olmalıdır (`"Asia/Tokyo"`).
- `parts.numbers`'ı sonradan değiştirip rakamların gizlenmesini beklemek: `parts` bir kez okunur.
- Saat ekran dışındayken kendi durumunu `onTick` ile sürmek: yalnızca saat görünürken çağrılır.
